import { AI_USAGE_CONFIG, type AIFeatureKey } from '../../config/ai';
import { AIUsageModel } from '../../models/AIUsage';
import { AppError } from '../../utils/AppError';
import type { TokenUsage } from './aiProvider.interface';
import { getAIProvider } from './providerRegistry';

const activeInFlightRequests = new Set<string>();

function getStartOfUtcDay(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
  );
}

export function acquireInFlightLock(userId: string, feature: AIFeatureKey): () => void {
  const key = `${userId}:${feature}`;
  if (activeInFlightRequests.has(key)) {
    throw new AppError(
      'An AI request for this feature is already in progress. Please wait for it to complete.',
      409,
      'DUPLICATE_AI_REQUEST',
    );
  }
  activeInFlightRequests.add(key);
  return () => {
    activeInFlightRequests.delete(key);
  };
}

export async function assertDailyAIQuotaAvailable(userId: string): Promise<void> {
  const startOfDay = getStartOfUtcDay();
  const usedToday = await AIUsageModel.countDocuments({
    userId,
    createdAt: { $gte: startOfDay },
  });

  if (usedToday >= AI_USAGE_CONFIG.dailyUserLimit) {
    throw new AppError(
      `Daily AI request limit (${AI_USAGE_CONFIG.dailyUserLimit}) reached. Deterministic features remain available; please try again tomorrow.`,
      429,
      'AI_DAILY_LIMIT_EXCEEDED',
    );
  }
}

export async function recordAIUsage(params: {
  userId: string;
  feature: AIFeatureKey;
  provider: string;
  modelName: string;
  tokenUsage?: TokenUsage;
}): Promise<void> {
  await AIUsageModel.create({
    userId: params.userId,
    feature: params.feature,
    provider: params.provider,
    modelName: params.modelName,
    requestCount: 1,
    ...(params.tokenUsage ? { tokenUsage: params.tokenUsage } : {}),
  });
}

export interface AIUsageSummary {
  provider: string;
  model: string;
  providerAvailable: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  totalRequestsAllTime: number;
  byFeatureToday: Record<AIFeatureKey, number>;
  recentUsage: Array<{
    id: string;
    feature: AIFeatureKey;
    provider: string;
    model: string;
    createdAt: string;
  }>;
}

export async function getUserAIUsageSummary(userId: string): Promise<AIUsageSummary> {
  const provider = getAIProvider();
  const startOfDay = getStartOfUtcDay();

  const [todayRecords, totalRequestsAllTime, recentRecords] = await Promise.all([
    AIUsageModel.find({ userId, createdAt: { $gte: startOfDay } }).select('feature'),
    AIUsageModel.countDocuments({ userId }),
    AIUsageModel.find({ userId }).sort({ createdAt: -1 }).limit(15),
  ]);

  const byFeatureToday: Record<AIFeatureKey, number> = {
    resume_review: 0,
    bullet_generation: 0,
    resume_tailoring: 0,
    skill_gap: 0,
    roadmap_generation: 0,
    career_assistant: 0,
  };

  for (const rec of todayRecords) {
    if (rec.feature in byFeatureToday) {
      byFeatureToday[rec.feature] += 1;
    }
  }

  const usedToday = todayRecords.length;
  const dailyLimit = AI_USAGE_CONFIG.dailyUserLimit;

  return {
    provider: provider.name,
    model: provider.model,
    providerAvailable: provider.isAvailable(),
    dailyLimit,
    usedToday,
    remainingToday: Math.max(0, dailyLimit - usedToday),
    totalRequestsAllTime,
    byFeatureToday,
    recentUsage: recentRecords.map((r) => ({
      id: r._id.toString(),
      feature: r.feature,
      provider: r.provider,
      model: r.modelName,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
