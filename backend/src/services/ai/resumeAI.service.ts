import { z } from 'zod';
import { AI_GROUNDING_SYSTEM_RULE, AI_USAGE_CONFIG } from '../../config/ai';
import { ResumeModel } from '../../models/Resume';
import {
  ResumeAIAnalysisModel,
  toSafeResumeAIAnalysis,
  type SafeResumeAIAnalysis,
} from '../../models/ResumeAIAnalysis';
import { AppError } from '../../utils/AppError';
import { assertValidObjectId } from '../job.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

const resumeReviewOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summary: z.string().min(1).max(1500),
  sectionScores: z
    .array(
      z.object({
        section: z.string().min(1).max(80),
        score: z.number().min(0).max(100),
        feedback: z.string().min(1).max(600),
      }),
    )
    .min(1)
    .max(10),
  strengths: z.array(z.string().min(1).max(400)).max(10),
  weaknesses: z.array(z.string().min(1).max(400)).max(10),
  suggestions: z
    .array(
      z.object({
        section: z.string().min(1).max(80),
        issue: z.string().min(1).max(400),
        suggestion: z.string().min(1).max(600),
        requiresUserConfirmation: z.boolean().default(true),
      }),
    )
    .max(15),
  priorityImprovements: z.array(z.string().min(1).max(400)).max(8),
  extractedFactsSummary: z.array(z.string().min(1).max(300)).max(12),
});

export async function analyzeResumeWithAI(
  userId: string,
  resumeId: string,
): Promise<SafeResumeAIAnalysis> {
  assertValidObjectId(resumeId, 'resume identifier');
  const resume = await ResumeModel.findOne({ _id: resumeId, userId });
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'resume_review');

  try {
    const resumeContext = JSON.stringify(
      {
        fileName: resume.originalFileName,
        parsedData: resume.parsedData,
        extractedTextExcerpt: (resume.extractedText ?? '').slice(
          0,
          AI_USAGE_CONFIG.maxPromptChars,
        ),
      },
      null,
      2,
    );

    const prompt = [
      'Review the following resume data and return a JSON object matching the required schema:',
      '{',
      '  "overallScore": number (0-100),',
      '  "summary": string,',
      '  "sectionScores": [{ "section": string, "score": number (0-100), "feedback": string }],',
      '  "strengths": string[],',
      '  "weaknesses": string[],',
      '  "suggestions": [{ "section": string, "issue": string, "suggestion": string, "requiresUserConfirmation": boolean }],',
      '  "priorityImprovements": string[],',
      '  "extractedFactsSummary": string[]',
      '}',
      '',
      'Evaluate structure, clarity, readability, professional language, project & experience descriptions, skills presentation, achievement descriptions, formatting issues, and missing/weak sections.',
      'Only cite facts actually present in the resume below. Do not invent metrics, employers, or skills.',
      '',
      resumeContext,
    ].join('\n');

    const result = await provider.generateStructured({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
      schema: resumeReviewOutputSchema,
    });

    await recordAIUsage({
      userId,
      feature: 'resume_review',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    const created = await ResumeAIAnalysisModel.create({
      userId,
      resumeId: resume._id,
      overallScore: Math.round(result.data.overallScore),
      summary: result.data.summary,
      sectionScores: result.data.sectionScores,
      strengths: result.data.strengths,
      weaknesses: result.data.weaknesses,
      suggestions: result.data.suggestions,
      priorityImprovements: result.data.priorityImprovements,
      extractedFactsSummary: result.data.extractedFactsSummary,
      provider: provider.name,
      modelName: provider.model,
    });

    return toSafeResumeAIAnalysis(created);
  } finally {
    release();
  }
}

export async function listResumeAIAnalyses(
  userId: string,
  resumeId: string,
): Promise<SafeResumeAIAnalysis[]> {
  assertValidObjectId(resumeId, 'resume identifier');
  const resume = await ResumeModel.findOne({ _id: resumeId, userId }).select('_id');
  if (!resume) {
    throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
  }

  const analyses = await ResumeAIAnalysisModel.find({
    userId,
    resumeId: resume._id,
  }).sort({ createdAt: -1 });

  return analyses.map(toSafeResumeAIAnalysis);
}

export async function getResumeAIAnalysisById(
  userId: string,
  analysisId: string,
): Promise<SafeResumeAIAnalysis> {
  assertValidObjectId(analysisId, 'analysis identifier');
  const analysis = await ResumeAIAnalysisModel.findOne({ _id: analysisId, userId });
  if (!analysis) {
    throw new AppError('Resume AI analysis not found.', 404, 'ANALYSIS_NOT_FOUND');
  }
  return toSafeResumeAIAnalysis(analysis);
}
