import type {
  ResumeDetail,
  ResumeSummary,
  UpdateResumeAnalysisPayload,
} from '@/types/resume';
import { apiClient } from './apiClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export async function uploadResumeApi(
  file: File,
  onUploadProgress?: (percent: number) => void,
): Promise<ResumeDetail> {
  const formData = new FormData();
  formData.append('resume', file);

  const response = await apiClient.post<ApiSuccessEnvelope<{ resume: ResumeDetail }>>(
    '/resumes',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000,
      onUploadProgress: (event) => {
        if (onUploadProgress && event.total && event.total > 0) {
          const percent = Math.round((event.loaded * 100) / event.total);
          onUploadProgress(percent);
        }
      },
    },
  );

  return response.data.data.resume;
}

export async function listResumesApi(): Promise<ResumeSummary[]> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ resumes: ResumeSummary[] }>>(
    '/resumes',
  );
  return response.data.data.resumes;
}

export async function getResumeByIdApi(id: string): Promise<ResumeDetail> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ resume: ResumeDetail }>>(
    `/resumes/${id}`,
  );
  return response.data.data.resume;
}

export async function updateResumeAnalysisApi(
  id: string,
  payload: UpdateResumeAnalysisPayload,
): Promise<ResumeDetail> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ resume: ResumeDetail }>>(
    `/resumes/${id}/analysis`,
    payload,
  );
  return response.data.data.resume;
}

export async function setPrimaryResumeApi(id: string): Promise<ResumeSummary> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ resume: ResumeSummary }>>(
    `/resumes/${id}/primary`,
  );
  return response.data.data.resume;
}

export async function deleteResumeApi(id: string): Promise<void> {
  await apiClient.delete(`/resumes/${id}`);
}
