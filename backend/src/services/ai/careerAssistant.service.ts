import { AI_GROUNDING_SYSTEM_RULE } from '../../config/ai';
import {
  CareerConversationModel,
  toSafeConversationDetail,
  toSafeConversationSummary,
  type SafeCareerConversationDetail,
  type SafeCareerConversationSummary,
} from '../../models/CareerConversation';
import { JobModel } from '../../models/Job';
import { JobAnalysisModel } from '../../models/JobAnalysis';
import { LearningRoadmapModel } from '../../models/LearningRoadmap';
import { ResumeModel } from '../../models/Resume';
import { ResumeAIAnalysisModel } from '../../models/ResumeAIAnalysis';
import { AppError } from '../../utils/AppError';
import type {
  CreateConversationInput,
  SendMessageInput,
} from '../../validators/ai.validator';
import { assertValidObjectId } from '../job.service';
import {
  acquireInFlightLock,
  assertDailyAIQuotaAvailable,
  recordAIUsage,
} from './aiUsage.service';
import { getAIProvider } from './providerRegistry';

async function validateOwnedContextReferences(
  userId: string,
  refs: { resumeId?: string; jobId?: string; roadmapId?: string },
) {
  const result: {
    resumeId?: string;
    jobId?: string;
    roadmapId?: string;
  } = {};

  if (refs.resumeId) {
    assertValidObjectId(refs.resumeId, 'resume identifier');
    const resume = await ResumeModel.findOne({ _id: refs.resumeId, userId }).select('_id');
    if (!resume) {
      throw new AppError('Resume not found.', 404, 'RESUME_NOT_FOUND');
    }
    result.resumeId = resume._id.toString();
  }

  if (refs.jobId) {
    assertValidObjectId(refs.jobId, 'job identifier');
    const job = await JobModel.findOne({ _id: refs.jobId, userId }).select('_id');
    if (!job) {
      throw new AppError('Job not found.', 404, 'JOB_NOT_FOUND');
    }
    result.jobId = job._id.toString();
  }

  if (refs.roadmapId) {
    assertValidObjectId(refs.roadmapId, 'roadmap identifier');
    const roadmap = await LearningRoadmapModel.findOne({
      _id: refs.roadmapId,
      userId,
    }).select('_id');
    if (!roadmap) {
      throw new AppError('Roadmap not found.', 404, 'ROADMAP_NOT_FOUND');
    }
    result.roadmapId = roadmap._id.toString();
  }

  return result;
}

async function buildScopedCareerContext(
  userId: string,
  refs: { resumeId?: string; jobId?: string; roadmapId?: string },
): Promise<string> {
  const parts: string[] = [];

  if (refs.resumeId) {
    const [resume, latestAIReview] = await Promise.all([
      ResumeModel.findOne({ _id: refs.resumeId, userId }),
      ResumeAIAnalysisModel.findOne({ resumeId: refs.resumeId, userId }).sort({
        createdAt: -1,
      }),
    ]);
    if (resume) {
      parts.push(
        `SELECTED RESUME (${resume.originalFileName}): ${JSON.stringify(resume.parsedData)}`,
      );
    }
    if (latestAIReview) {
      parts.push(
        `LATEST AI RESUME REVIEW: Score ${latestAIReview.overallScore}/100. Strengths: ${latestAIReview.strengths.join('; ')}. Weaknesses: ${latestAIReview.weaknesses.join('; ')}`,
      );
    }
  }

  if (refs.jobId) {
    const job = await JobModel.findOne({ _id: refs.jobId, userId });
    if (job) {
      parts.push(
        `SELECTED JOB (${job.title} at ${job.company}, ${job.jobType}): ${JSON.stringify(job.extractedRequirements)}`,
      );
    }
    if (refs.resumeId) {
      const latestMatch = await JobAnalysisModel.findOne({
        userId,
        jobId: refs.jobId,
        resumeId: refs.resumeId,
      }).sort({ analyzedAt: -1 });
      if (latestMatch) {
        parts.push(
          `DETERMINISTIC MATCH RESULT: ${latestMatch.overallScore}/100. Matched skills: ${latestMatch.matchedSkills.join(', ')}. Missing required skills: ${latestMatch.missingRequiredSkills.join(', ')}.`,
        );
      }
    }
  }

  if (refs.roadmapId) {
    const roadmap = await LearningRoadmapModel.findOne({
      _id: refs.roadmapId,
      userId,
    });
    if (roadmap) {
      parts.push(
        `SELECTED ROADMAP (${roadmap.title}, ${roadmap.progress}% complete): Target role ${roadmap.targetRole}`,
      );
    }
  }

  if (parts.length === 0) {
    parts.push(
      'No specific resume, job, or roadmap was selected for this message. If the user asks about specific resume/job details, let them know they can select a resume or job in the context panel.',
    );
  }

  return parts.join('\n\n');
}

export async function createConversation(
  userId: string,
  input: CreateConversationInput,
): Promise<SafeCareerConversationDetail> {
  const validatedRefs = await validateOwnedContextReferences(userId, {
    resumeId: input.resumeId,
    jobId: input.jobId,
    roadmapId: input.roadmapId,
  });

  const doc = await CareerConversationModel.create({
    userId,
    title: input.title ?? 'New Career Conversation',
    contextReferences: validatedRefs,
    messages: [],
  });

  return toSafeConversationDetail(doc);
}

export async function listConversations(
  userId: string,
): Promise<SafeCareerConversationSummary[]> {
  const docs = await CareerConversationModel.find({ userId })
    .select('-messages')
    .sort({ updatedAt: -1 });
  return docs.map(toSafeConversationSummary);
}

export async function getConversationById(
  userId: string,
  conversationId: string,
): Promise<SafeCareerConversationDetail> {
  assertValidObjectId(conversationId, 'conversation identifier');
  const doc = await CareerConversationModel.findOne({ _id: conversationId, userId });
  if (!doc) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
  return toSafeConversationDetail(doc);
}

export async function sendConversationMessage(
  userId: string,
  conversationId: string,
  input: SendMessageInput,
): Promise<{
  conversation: SafeCareerConversationDetail;
  reply: string;
}> {
  assertValidObjectId(conversationId, 'conversation identifier');
  const doc = await CareerConversationModel.findOne({ _id: conversationId, userId });
  if (!doc) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }

  const nextRefs = await validateOwnedContextReferences(userId, {
    resumeId: input.resumeId ?? doc.contextReferences?.resumeId?.toString(),
    jobId: input.jobId ?? doc.contextReferences?.jobId?.toString(),
    roadmapId: input.roadmapId ?? doc.contextReferences?.roadmapId?.toString(),
  });

  await assertDailyAIQuotaAvailable(userId);
  const provider = getAIProvider();
  const release = acquireInFlightLock(userId, 'career_assistant');

  try {
    const contextText = await buildScopedCareerContext(userId, nextRefs);
    const recentHistory = doc.messages
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const prompt = [
      'USER CAREER CONTEXT (verified from database):',
      contextText,
      '',
      recentHistory ? `RECENT CONVERSATION:\n${recentHistory}\n` : '',
      `USER QUESTION: ${input.content}`,
      '',
      'Provide a helpful, concise, grounded response based strictly on the verified context above. If information is missing, say so clearly.',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await provider.generateText({
      systemInstruction: AI_GROUNDING_SYSTEM_RULE,
      prompt,
    });

    await recordAIUsage({
      userId,
      feature: 'career_assistant',
      provider: provider.name,
      modelName: provider.model,
      tokenUsage: result.tokenUsage,
    });

    doc.contextReferences = nextRefs as typeof doc.contextReferences;
    doc.messages.push(
      { role: 'user', content: input.content, createdAt: new Date() },
      { role: 'assistant', content: result.text, createdAt: new Date() },
    );

    if (doc.title === 'New Career Conversation' && doc.messages.length <= 2) {
      doc.title = input.content.slice(0, 60);
    }

    await doc.save();

    return {
      conversation: toSafeConversationDetail(doc),
      reply: result.text,
    };
  } finally {
    release();
  }
}

export async function deleteConversation(
  userId: string,
  conversationId: string,
): Promise<void> {
  assertValidObjectId(conversationId, 'conversation identifier');
  const result = await CareerConversationModel.deleteOne({
    _id: conversationId,
    userId,
  });
  if (result.deletedCount === 0) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
}
