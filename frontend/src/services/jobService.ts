import type {
  CreateJobPayload,
  JobAnalysisDetail,
  JobAnalysisSummary,
  JobDetail,
  JobStatus,
  JobSummary,
  UpdateJobPayload,
} from '@/types/job';
import { apiClient } from './apiClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export async function createJobApi(payload: CreateJobPayload): Promise<JobDetail> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ job: JobDetail }>>(
    '/jobs',
    payload,
  );
  return response.data.data.job;
}

export async function listJobsApi(params?: {
  status?: JobStatus;
  search?: string;
}): Promise<JobSummary[]> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ jobs: JobSummary[] }>>(
    '/jobs',
    { params },
  );
  return response.data.data.jobs;
}

export async function getJobByIdApi(id: string): Promise<JobDetail> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ job: JobDetail }>>(
    `/jobs/${id}`,
  );
  return response.data.data.job;
}

export async function updateJobApi(
  id: string,
  payload: UpdateJobPayload,
): Promise<JobDetail> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ job: JobDetail }>>(
    `/jobs/${id}`,
    payload,
  );
  return response.data.data.job;
}

export async function updateJobStatusApi(
  id: string,
  status: JobStatus,
): Promise<JobSummary> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ job: JobSummary }>>(
    `/jobs/${id}/status`,
    { status },
  );
  return response.data.data.job;
}

export async function deleteJobApi(id: string): Promise<void> {
  await apiClient.delete(`/jobs/${id}`);
}

export async function analyzeJobApi(
  jobId: string,
  resumeId: string,
): Promise<JobAnalysisDetail> {
  const response = await apiClient.post<
    ApiSuccessEnvelope<{ analysis: JobAnalysisDetail }>
  >(`/jobs/${jobId}/analyze`, { resumeId });
  return response.data.data.analysis;
}

export async function listJobAnalysesApi(
  jobId: string,
): Promise<JobAnalysisSummary[]> {
  const response = await apiClient.get<
    ApiSuccessEnvelope<{ analyses: JobAnalysisSummary[] }>
  >(`/jobs/${jobId}/analyses`);
  return response.data.data.analyses;
}

export async function getAnalysisByIdApi(
  analysisId: string,
): Promise<JobAnalysisDetail> {
  const response = await apiClient.get<
    ApiSuccessEnvelope<{ analysis: JobAnalysisDetail }>
  >(`/analyses/${analysisId}`);
  return response.data.data.analysis;
}
