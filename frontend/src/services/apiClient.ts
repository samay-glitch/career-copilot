import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponseData } from '@/types/auth';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface AuthBridge {
  getAccessToken: () => string | null;
  onSessionRefreshed: (data: AuthResponseData) => void;
  onSessionExpired: () => void;
}

let authBridge: AuthBridge | null = null;
let activeRefreshPromise: Promise<string | null> | null = null;

export function registerAuthBridge(bridge: AuthBridge): void {
  authBridge = bridge;
}

const AUTH_BYPASS_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
];

function shouldBypassRefresh(url?: string): boolean {
  if (!url) {
    return false;
  }
  return AUTH_BYPASS_PATHS.some((path) => url.includes(path));
}

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const response = await apiClient.post<{
        success: true;
        data: AuthResponseData;
      }>('/auth/refresh');
      const data = response.data.data;
      authBridge?.onSessionRefreshed(data);
      return data.accessToken;
    } catch {
      authBridge?.onSessionExpired();
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = authBridge?.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      !originalRequest ||
      error.response?.status !== 401 ||
      originalRequest._retry ||
      shouldBypassRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const newAccessToken = await refreshAccessTokenSingleFlight();

    if (!newAccessToken) {
      return Promise.reject(error);
    }

    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
    return apiClient(originalRequest);
  },
);
