import crypto from 'node:crypto';
import { z } from 'zod';
import { AI_GROUNDING_SYSTEM_RULE } from '../../config/ai';
import { JobModel } from '../../models/Job';
import {
  computeRoadmapProgress,
  LearningRoadmapModel,
  toSafeLearningRoadmap,
  type RoadmapStage,
  type SafeLearningRoadmap,
} from '../../models/LearningRoadmap';
import { ResumeModel } from '../../models/Resume';
import { AppError } from '../../utils/AppError';
import type {
  CreateRoadmapInput,
  UpdateRoadmapInput,
  UpdateRoadmapProgressInput,
} from '../../validators/ai.validator';
import { assertValidObjectId } from '../job.service';
import { matchResumeToJob } from '../matching.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

const roadmapOutputSchema = z.object({
  title: z.string().min(3).max(200),
  currentSkillAssessment: z.string().min(10).max(1500),
  learningObjectives: z.array(z.string().max(300)).min(1).max(10),
  estimatedDuration: z.string().min(2).max(100),
  stages: z
    .array(
      z.object({
        order: z.number().int().min(1),
        title: z.string().min(2).max(200),
        topics: z.array(z.string().max(200)).max(12),
        practicalExercises: z.array(z.string().max(400)).max(8),
        projectMilestone: z.string().max(400).optional(),
        estimatedDuration: z.string().min(2).max(100),
        completionCriteria: z.string().min(2).max(400),
        recommendedResources: z.array(z.string().max(300)).max(8).default([]),
        tasks: z
          .array(
            z.object({
              title: z.string().min(2).max(200),
              description: z.string().max(600).optional(),
            }),
          )
          .min(1)
          .max(10),
      }),
    )
    .min(1)
    .max(8),
});

export async function createLearningRoadmap(
  userId: string,
  input: CreateRoadmapInput,
): Promise<SafeLearningRoadmap> {
  let jobContext: Record<string, unknown> | null = null;
  let resumeContext: Record<string, unknown> | null = null;
  let matchContext: Record<string, unknown> | null = null;

  let jobDoc = null;
  if (input.jobId) {
    assertValidObjectId(input.jobId, 'job identifier');
    jobDoc = await JobModel.findOne({ _id: input.jobId, userId });
    if (!jobDoc) {
      throw new AppError('Job not found.', 404, 'JOB_NOT_FOUND');
    }
    jobContext = {
      title: jobDoc.title,
      company: jobDoc.company,
      extractedRequirements: jobDoc.extractedRequirements,
    };
  }

  let resumeDoc = null;
  if (input.resumeId) {
    assertValidObjectId(input.resumeId, 'resume identifier');
    resumeDoc = await ResumeModel.findOne({ _id: input.resumeId, userId });
    if (!resumeDoc) {
      throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
    }
    resumeContext = {
      skills: resumeDoc.parsedData.skills,
      education: resumeDoc.parsedData.education,
      experienceCount: resumeDoc.parsedData.experience.length,
      projectsCount: resumeDoc.parsedData.projects.length,
    };
  }

  if (jobDoc && resumeDoc) {
    const match = matchResumeToJob(
      resumeDoc.parsedData,
      resumeDoc.extractedText ?? '',
      jobDoc.extractedRequirements,
    );
    matchContext = {
      overallScore: match.overallScore,
      matchedSkills: match.matchedSkills,
      missingRequiredSkills: match.missingRequiredSkills,
      missingPreferredSkills: match.missingPreferredSkills,
    };
  }

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'roadmap_generation');

  try {
    const prompt = [
      'Generate a realistic, ordered learning roadmap as JSON matching this schema:',
      '{',
      '  "title": string,',
      '  "currentSkillAssessment": string,',
      '  "learningObjectives": string[],',
      '  "estimatedDuration": string,',
      '  "stages": [',
      '    {',
      '      "order": number,',
      '      "title": string,',
      '      "topics": string[],',
      '      "practicalExercises": string[],',
      '      "projectMilestone": string,',
      '      "estimatedDuration": string,',
      '      "completionCriteria": string,',
      '      "recommendedResources": string[],',
      '      "tasks": [{ "title": string, "description": string }]',
      '    }',
      '  ]',
      '}',
      '',
      `Target Role: ${input.targetRole}`,
      jobContext ? `Target Job Context: ${JSON.stringify(jobContext)}` : '',
      resumeContext ? `User Resume Context: ${JSON.stringify(resumeContext)}` : '',
      matchContext ? `Deterministic Match Gaps: ${JSON.stringify(matchContext)}` : '',
      'Use realistic, indicative durations (never promise job placement). Only include reliable, well-known official docs or resources.',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await provider.generateStructured({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
      schema: roadmapOutputSchema,
    });

    await recordAIUsage({
      userId,
      feature: 'roadmap_generation',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    const stages: RoadmapStage[] = result.data.stages.map((stage) => ({
      ...stage,
      tasks: stage.tasks.map((task) => ({
        id: crypto.randomUUID(),
        title: task.title,
        ...(task.description ? { description: task.description } : {}),
        completed: false,
      })),
    }));

    const created = await LearningRoadmapModel.create({
      userId,
      ...(jobDoc ? { jobId: jobDoc._id } : {}),
      ...(resumeDoc ? { resumeId: resumeDoc._id } : {}),
      title: result.data.title,
      targetRole: input.targetRole,
      currentSkillAssessment: result.data.currentSkillAssessment,
      learningObjectives: result.data.learningObjectives,
      stages,
      progress: 0,
      estimatedDuration: result.data.estimatedDuration,
      status: 'active',
      disclaimer:
        'Durations are indicative estimates for self-paced study and do not guarantee employment or interview selection.',
      provider: provider.name,
      modelName: provider.model,
    });

    return toSafeLearningRoadmap(created);
  } finally {
    release();
  }
}

export async function listUserRoadmaps(userId: string): Promise<SafeLearningRoadmap[]> {
  const docs = await LearningRoadmapModel.find({ userId }).sort({ createdAt: -1 });
  return docs.map(toSafeLearningRoadmap);
}

export async function getRoadmapById(
  userId: string,
  roadmapId: string,
): Promise<SafeLearningRoadmap> {
  assertValidObjectId(roadmapId, 'roadmap identifier');
  const doc = await LearningRoadmapModel.findOne({ _id: roadmapId, userId });
  if (!doc) {
    throw new AppError('Learning roadmap not found.', 404, 'ROADMAP_NOT_FOUND');
  }
  return toSafeLearningRoadmap(doc);
}

export async function updateRoadmap(
  userId: string,
  roadmapId: string,
  input: UpdateRoadmapInput,
): Promise<SafeLearningRoadmap> {
  assertValidObjectId(roadmapId, 'roadmap identifier');
  const doc = await LearningRoadmapModel.findOne({ _id: roadmapId, userId });
  if (!doc) {
    throw new AppError('Learning roadmap not found.', 404, 'ROADMAP_NOT_FOUND');
  }

  if (input.title !== undefined) doc.title = input.title;
  if (input.status !== undefined) doc.status = input.status;
  if (input.stages !== undefined) {
    doc.stages = input.stages;
    doc.progress = computeRoadmapProgress(doc.stages);
    doc.markModified('stages');
  }

  await doc.save();
  return toSafeLearningRoadmap(doc);
}

export async function updateRoadmapTaskProgress(
  userId: string,
  roadmapId: string,
  input: UpdateRoadmapProgressInput,
): Promise<SafeLearningRoadmap> {
  assertValidObjectId(roadmapId, 'roadmap identifier');
  const doc = await LearningRoadmapModel.findOne({ _id: roadmapId, userId });
  if (!doc) {
    throw new AppError('Learning roadmap not found.', 404, 'ROADMAP_NOT_FOUND');
  }

  let found = false;
  for (const stage of doc.stages) {
    for (const task of stage.tasks) {
      if (task.id === input.taskId) {
        task.completed = input.completed;
        found = true;
      }
    }
  }

  if (!found) {
    throw new AppError('Roadmap task not found.', 404, 'TASK_NOT_FOUND');
  }

  doc.progress = computeRoadmapProgress(doc.stages);
  if (doc.progress === 100) {
    doc.status = 'completed';
  } else if (doc.status === 'completed') {
    doc.status = 'active';
  }

  doc.markModified('stages');
  await doc.save();
  return toSafeLearningRoadmap(doc);
}

export async function deleteRoadmap(
  userId: string,
  roadmapId: string,
): Promise<void> {
  assertValidObjectId(roadmapId, 'roadmap identifier');
  const result = await LearningRoadmapModel.deleteOne({ _id: roadmapId, userId });
  if (result.deletedCount === 0) {
    throw new AppError('Learning roadmap not found.', 404, 'ROADMAP_NOT_FOUND');
  }
}
