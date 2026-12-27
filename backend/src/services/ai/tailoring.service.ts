import { z } from 'zod';
import { AI_GROUNDING_SYSTEM_RULE } from '../../config/ai';
import { ResumeModel } from '../../models/Resume';
import {
  ResumeTailoringModel,
  toSafeResumeTailoring,
  type SafeResumeTailoring,
} from '../../models/ResumeTailoring';
import { AppError } from '../../utils/AppError';
import { assertValidObjectId, findOwnedJobOrThrow } from '../job.service';
import { matchResumeToJob } from '../matching.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

const tailoringOutputSchema = z.object({
  summary: z.string().min(1).max(1500),
  relevantSections: z.array(z.string().max(200)).max(10),
  skillsToHighlight: z.array(z.string().max(120)).max(20),
  relevantProjects: z.array(z.string().max(250)).max(10),
  supportedChanges: z
    .array(
      z.object({
        section: z.string().max(100),
        targetItem: z.string().max(200),
        suggestion: z.string().max(700),
        rationale: z.string().max(500),
      }),
    )
    .max(12),
  missingInformation: z.array(z.string().max(300)).max(10),
  genuineSkillGaps: z.array(z.string().max(200)).max(15),
  sectionOrderingAdvice: z.array(z.string().max(300)).max(6),
});

export async function generateJobTailoring(
  userId: string,
  jobId: string,
  resumeId: string,
): Promise<SafeResumeTailoring> {
  const job = await findOwnedJobOrThrow(userId, jobId);

  assertValidObjectId(resumeId, 'resume identifier');
  const resume = await ResumeModel.findOne({ _id: resumeId, userId });
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  const deterministicMatch = matchResumeToJob(
    resume.parsedData,
    resume.extractedText ?? '',
    job.extractedRequirements,
  );

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'resume_tailoring');

  try {
    const prompt = [
      'Provide job-specific resume tailoring advice as JSON matching this schema:',
      '{',
      '  "summary": string,',
      '  "relevantSections": string[],',
      '  "skillsToHighlight": string[],',
      '  "relevantProjects": string[],',
      '  "supportedChanges": [{ "section": string, "targetItem": string, "suggestion": string, "rationale": string }],',
      '  "missingInformation": string[],',
      '  "genuineSkillGaps": string[],',
      '  "sectionOrderingAdvice": string[]',
      '}',
      '',
      'Rules:',
      '- Never fabricate skills or experience to raise the match score.',
      '- Clearly separate supportedChanges (grounded in existing resume facts) from missingInformation (needs user input) and genuineSkillGaps (skills missing from the resume).',
      '',
      `Job: ${job.title} at ${job.company}`,
      `Job Requirements: ${JSON.stringify(job.extractedRequirements)}`,
      `Deterministic Baseline Match: ${JSON.stringify({
        overallScore: deterministicMatch.overallScore,
        matchedSkills: deterministicMatch.matchedSkills,
        missingRequiredSkills: deterministicMatch.missingRequiredSkills,
        missingPreferredSkills: deterministicMatch.missingPreferredSkills,
      })}`,
      `Resume Parsed Data: ${JSON.stringify(resume.parsedData)}`,
    ].join('\n');

    const result = await provider.generateStructured({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
      schema: tailoringOutputSchema,
    });

    await recordAIUsage({
      userId,
      feature: 'resume_tailoring',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    const created = await ResumeTailoringModel.create({
      userId,
      resumeId: resume._id,
      jobId: job._id,
      resumeFileName: resume.originalFileName,
      jobTitle: job.title,
      company: job.company,
      ...result.data,
      provider: provider.name,
      modelName: provider.model,
    });

    return toSafeResumeTailoring(created);
  } finally {
    release();
  }
}

export async function listJobTailoringHistory(
  userId: string,
  jobId: string,
): Promise<SafeResumeTailoring[]> {
  const job = await findOwnedJobOrThrow(userId, jobId);
  const docs = await ResumeTailoringModel.find({ userId, jobId: job._id })
    .sort({ createdAt: -1 })
    .limit(15);
  return docs.map(toSafeResumeTailoring);
}
