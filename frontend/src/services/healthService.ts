import { apiClient } from './apiClient';

export interface BackendHealthData {
  status: string;
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: string;
    connected: boolean;
  };
}

interface HealthApiResponse {
  success: boolean;
  data: BackendHealthData;
}

export async function fetchBackendHealth(): Promise<BackendHealthData> {
  const response = await apiClient.get<HealthApiResponse>('/health');
  return response.data.data;
}
