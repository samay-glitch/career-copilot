import { z } from 'zod';
import { AI_GROUNDING_SYSTEM_RULE } from '../../config/ai';
import { ResumeModel } from '../../models/Resume';
import { AppError } from '../../utils/AppError';
import { assertValidObjectId, findOwnedJobOrThrow } from '../job.service';
import { matchResumeToJob } from '../matching.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

const skillGapOutputSchema = z.object({
  currentStrengths: z.array(z.string().max(250)).max(12),
  missingTechnicalSkills: z.array(z.string().max(150)).max(15),
  prioritySkills: z
    .array(
      z.object({
        skill: z.string().max(100),
        priority: z.enum(['high', 'medium', 'low']),
        difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
        reason: z.string().max(400),
      }),
    )
    .max(15),
  optionalSkills: z.array(z.string().max(150)).max(12),
  practicalExercises: z.array(z.string().max(400)).max(10),
  projectIdeas: z
    .array(
      z.object({
        title: z.string().max(150),
        description: z.string().max(500),
        skillsPracticed: z.array(z.string().max(80)).max(8),
      }),
    )
    .max(6),
  learningSequence: z.array(z.string().max(300)).max(10),
});

export interface SkillGapAnalysisResult {
  jobId: string;
  resumeId: string;
  deterministicBaseline: {
    overallScore: number;
    matchedSkills: string[];
    missingRequiredSkills: string[];
    missingPreferredSkills: string[];
  };
  aiAnalysis: z.infer<typeof skillGapOutputSchema>;
  disclaimer: string;
  provider: string;
  model: string;
}

export async function generateSkillGapAnalysis(
  userId: string,
  jobId: string,
  resumeId: string,
): Promise<SkillGapAnalysisResult> {
  const job = await findOwnedJobOrThrow(userId, jobId);

  assertValidObjectId(resumeId, 'resume identifier');
  const resume = await ResumeModel.findOne({ _id: resumeId, userId });
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  const deterministic = matchResumeToJob(
    resume.parsedData,
    resume.extractedText ?? '',
    job.extractedRequirements,
  );

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'skill_gap');

  try {
    const prompt = [
      'Analyze the candidate skill gaps for this job based strictly on the deterministic match baseline and resume data. Return JSON:',
      '{',
      '  "currentStrengths": string[],',
      '  "missingTechnicalSkills": string[],',
      '  "prioritySkills": [{ "skill": string, "priority": "high"|"medium"|"low", "difficulty": "beginner"|"intermediate"|"advanced", "reason": string }],',
      '  "optionalSkills": string[],',
      '  "practicalExercises": string[],',
      '  "projectIdeas": [{ "title": string, "description": string, "skillsPracticed": string[] }],',
      '  "learningSequence": string[]',
      '}',
      '',
      `Target Job: ${job.title} at ${job.company}`,
      `Deterministic Match Baseline: ${JSON.stringify({
        overallScore: deterministic.overallScore,
        matchedSkills: deterministic.matchedSkills,
        missingRequiredSkills: deterministic.missingRequiredSkills,
        missingPreferredSkills: deterministic.missingPreferredSkills,
      })}`,
      `Resume Projects & Experience: ${JSON.stringify({
        projects: resume.parsedData.projects,
        experience: resume.parsedData.experience,
      })}`,
    ].join('\n');

    const result = await provider.generateStructured({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
      schema: skillGapOutputSchema,
    });

    await recordAIUsage({
      userId,
      feature: 'skill_gap',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    return {
      jobId: job._id.toString(),
      resumeId: resume._id.toString(),
      deterministicBaseline: {
        overallScore: deterministic.overallScore,
        matchedSkills: deterministic.matchedSkills,
        missingRequiredSkills: deterministic.missingRequiredSkills,
        missingPreferredSkills: deterministic.missingPreferredSkills,
      },
      aiAnalysis: result.data,
      disclaimer:
        'Skill-gap analysis contextualizes deterministic match results. Completing a roadmap builds readiness but does not guarantee selection or employment.',
      provider: provider.name,
      model: provider.model,
    };
  } finally {
    release();
  }
}
