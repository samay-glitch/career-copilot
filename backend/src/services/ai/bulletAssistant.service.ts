import { z } from 'zod';
import { AI_GROUNDING_SYSTEM_RULE } from '../../config/ai';
import { ResumeModel } from '../../models/Resume';
import {
  ResumeBulletGenerationModel,
  toSafeResumeBulletGeneration,
  type SafeResumeBulletGeneration,
} from '../../models/ResumeBulletGeneration';
import { AppError } from '../../utils/AppError';
import type { GenerateBulletsInput } from '../../validators/ai.validator';
import { assertValidObjectId } from '../job.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

const bulletOutputSchema = z.object({
  alternatives: z
    .array(
      z.object({
        bullet: z.string().min(5).max(800),
        explanation: z.string().min(5).max(500),
        missingInfoPlaceholders: z.array(z.string().max(150)).max(6).default([]),
      }),
    )
    .min(1)
    .max(5),
});

export async function generateBulletAlternatives(
  userId: string,
  input: GenerateBulletsInput,
): Promise<SafeResumeBulletGeneration> {
  let resumeIdObj = undefined;
  if (input.resumeId) {
    assertValidObjectId(input.resumeId, 'resume identifier');
    const resume = await ResumeModel.findOne({ _id: input.resumeId, userId }).select('_id');
    if (!resume) {
      throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
    }
    resumeIdObj = resume._id;
  }

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'bullet_generation');

  try {
    const prompt = [
      'Improve the following resume bullet point or description and return JSON:',
      '{',
      '  "alternatives": [',
      '    {',
      '      "bullet": string,',
      '      "explanation": string,',
      '      "missingInfoPlaceholders": string[]',
      '    }',
      '  ]',
      '}',
      '',
      `Target writing style: ${input.style}`,
      `Original text: ${input.originalText}`,
      input.additionalContext
        ? `Additional verified context from user: ${input.additionalContext}`
        : 'Additional context: None provided.',
      '',
      'Generate 3 distinct alternatives. Preserve original meaning, use strong action verbs, remove fluff, and DO NOT invent numbers, metrics, or technologies not mentioned above. If a metric would strengthen the bullet, put a placeholder like "[add latency improvement %]" in missingInfoPlaceholders and/or the bullet.',
    ].join('\n');

    const result = await provider.generateStructured({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
      schema: bulletOutputSchema,
    });

    await recordAIUsage({
      userId,
      feature: 'bullet_generation',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    const created = await ResumeBulletGenerationModel.create({
      userId,
      ...(resumeIdObj ? { resumeId: resumeIdObj } : {}),
      originalText: input.originalText,
      ...(input.additionalContext ? { additionalContext: input.additionalContext } : {}),
      style: input.style,
      generatedAlternatives: result.data.alternatives,
      provider: provider.name,
      modelName: provider.model,
    });

    return toSafeResumeBulletGeneration(created);
  } finally {
    release();
  }
}

export async function listBulletHistory(
  userId: string,
): Promise<SafeResumeBulletGeneration[]> {
  const docs = await ResumeBulletGenerationModel.find({ userId })
    .sort({ createdAt: -1 })
    .limit(20);
  return docs.map(toSafeResumeBulletGeneration);
}

export async function selectBulletAlternative(
  userId: string,
  generationId: string,
  selectedAlternative: string,
): Promise<SafeResumeBulletGeneration> {
  assertValidObjectId(generationId, 'bullet generation identifier');
  const doc = await ResumeBulletGenerationModel.findOne({ _id: generationId, userId });
  if (!doc) {
    throw new AppError('Bullet generation record not found.', 404, 'NOT_FOUND');
  }

  doc.selectedAlternative = selectedAlternative;
  await doc.save();
  return toSafeResumeBulletGeneration(doc);
}
