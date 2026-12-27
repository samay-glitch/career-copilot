import type {
  AIUsageSummary,
  BulletStyle,
  CareerConversationDetail,
  CareerConversationSummary,
  LearningRoadmap,
  ResumeAIAnalysis,
  ResumeBulletGeneration,
  ResumeTailoring,
  SkillGapAnalysisResult,
} from '@/types/ai';
import { apiClient } from './apiClient';

interface ApiSuccess<T> {
  success: true;
  data: T;
}

// Resume AI Review
export async function analyzeResumeAIApi(resumeId: string): Promise<ResumeAIAnalysis> {
  const res = await apiClient.post<ApiSuccess<{ analysis: ResumeAIAnalysis }>>(
    `/ai/resumes/${resumeId}/analyze`,
    {},
    { timeout: 35000 },
  );
  return res.data.data.analysis;
}

export async function listResumeAIAnalysesApi(
  resumeId: string,
): Promise<ResumeAIAnalysis[]> {
  const res = await apiClient.get<ApiSuccess<{ analyses: ResumeAIAnalysis[] }>>(
    `/ai/resumes/${resumeId}/analyses`,
  );
  return res.data.data.analyses;
}

// Bullet Assistant
export async function generateBulletsApi(payload: {
  resumeId?: string;
  originalText: string;
  additionalContext?: string;
  style: BulletStyle;
}): Promise<ResumeBulletGeneration> {
  const res = await apiClient.post<ApiSuccess<{ generation: ResumeBulletGeneration }>>(
    '/ai/bullets/generate',
    payload,
    { timeout: 35000 },
  );
  return res.data.data.generation;
}

export async function listBulletHistoryApi(): Promise<ResumeBulletGeneration[]> {
  const res = await apiClient.get<ApiSuccess<{ history: ResumeBulletGeneration[] }>>(
    '/ai/bullets/history',
  );
  return res.data.data.history;
}

export async function selectBulletAlternativeApi(
  generationId: string,
  selectedAlternative: string,
): Promise<ResumeBulletGeneration> {
  const res = await apiClient.patch<ApiSuccess<{ generation: ResumeBulletGeneration }>>(
    `/ai/bullets/${generationId}/select`,
    { selectedAlternative },
  );
  return res.data.data.generation;
}

// Job Tailoring & Skill Gap
export async function tailorJobResumeApi(
  jobId: string,
  resumeId: string,
): Promise<ResumeTailoring> {
  const res = await apiClient.post<ApiSuccess<{ tailoring: ResumeTailoring }>>(
    `/ai/jobs/${jobId}/tailor`,
    { resumeId },
    { timeout: 35000 },
  );
  return res.data.data.tailoring;
}

export async function listTailorHistoryApi(jobId: string): Promise<ResumeTailoring[]> {
  const res = await apiClient.get<ApiSuccess<{ history: ResumeTailoring[] }>>(
    `/ai/jobs/${jobId}/tailor-history`,
  );
  return res.data.data.history;
}

export async function analyzeSkillGapApi(
  jobId: string,
  resumeId: string,
): Promise<SkillGapAnalysisResult> {
  const res = await apiClient.post<ApiSuccess<{ skillGap: SkillGapAnalysisResult }>>(
    `/ai/jobs/${jobId}/skill-gap`,
    { resumeId },
    { timeout: 35000 },
  );
  return res.data.data.skillGap;
}

// Learning Roadmaps
export async function createRoadmapApi(payload: {
  targetRole: string;
  jobId?: string;
  resumeId?: string;
}): Promise<LearningRoadmap> {
  const res = await apiClient.post<ApiSuccess<{ roadmap: LearningRoadmap }>>(
    '/roadmaps',
    payload,
    { timeout: 35000 },
  );
  return res.data.data.roadmap;
}

export async function listRoadmapsApi(): Promise<LearningRoadmap[]> {
  const res = await apiClient.get<ApiSuccess<{ roadmaps: LearningRoadmap[] }>>(
    '/roadmaps',
  );
  return res.data.data.roadmaps;
}

export async function updateRoadmapProgressApi(
  roadmapId: string,
  taskId: string,
  completed: boolean,
): Promise<LearningRoadmap> {
  const res = await apiClient.patch<ApiSuccess<{ roadmap: LearningRoadmap }>>(
    `/roadmaps/${roadmapId}/progress`,
    { taskId, completed },
  );
  return res.data.data.roadmap;
}

export async function updateRoadmapApi(
  roadmapId: string,
  payload: { title?: string; status?: 'active' | 'completed' | 'archived' },
): Promise<LearningRoadmap> {
  const res = await apiClient.patch<ApiSuccess<{ roadmap: LearningRoadmap }>>(
    `/roadmaps/${roadmapId}`,
    payload,
  );
  return res.data.data.roadmap;
}

export async function deleteRoadmapApi(roadmapId: string): Promise<void> {
  await apiClient.delete(`/roadmaps/${roadmapId}`);
}

// Conversational Career Assistant
export async function createConversationApi(payload: {
  title?: string;
  resumeId?: string;
  jobId?: string;
  roadmapId?: string;
}): Promise<CareerConversationDetail> {
  const res = await apiClient.post<
    ApiSuccess<{ conversation: CareerConversationDetail }>
  >('/ai/conversations', payload);
  return res.data.data.conversation;
}

export async function listConversationsApi(): Promise<CareerConversationSummary[]> {
  const res = await apiClient.get<
    ApiSuccess<{ conversations: CareerConversationSummary[] }>
  >('/ai/conversations');
  return res.data.data.conversations;
}

export async function getConversationApi(
  id: string,
): Promise<CareerConversationDetail> {
  const res = await apiClient.get<
    ApiSuccess<{ conversation: CareerConversationDetail }>
  >(`/ai/conversations/${id}`);
  return res.data.data.conversation;
}

export async function sendMessageApi(
  conversationId: string,
  payload: {
    content: string;
    resumeId?: string;
    jobId?: string;
    roadmapId?: string;
  },
): Promise<{ conversation: CareerConversationDetail; reply: string }> {
  const res = await apiClient.post<
    ApiSuccess<{ conversation: CareerConversationDetail; reply: string }>
  >(`/ai/conversations/${conversationId}/messages`, payload, { timeout: 35000 });
  return res.data.data;
}

export async function deleteConversationApi(id: string): Promise<void> {
  await apiClient.delete(`/ai/conversations/${id}`);
}

// AI Usage
export async function getAIUsageApi(): Promise<AIUsageSummary> {
  const res = await apiClient.get<ApiSuccess<{ usage: AIUsageSummary }>>('/ai/usage');
  return res.data.data.usage;
}
