import axios from 'axios';
import type {
  ApiErrorBody,
  AuthResponseData,
  AuthUser,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '@/types/auth';
import { apiClient } from './apiClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export async function registerUserApi(
  payload: RegisterPayload,
): Promise<AuthResponseData> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthResponseData>>(
    '/auth/register',
    payload,
  );
  return response.data.data;
}

export async function loginUserApi(
  payload: LoginPayload,
): Promise<AuthResponseData> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthResponseData>>(
    '/auth/login',
    payload,
  );
  return response.data.data;
}

export async function refreshSessionApi(): Promise<AuthResponseData> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthResponseData>>(
    '/auth/refresh',
  );
  return response.data.data;
}

export async function logoutUserApi(): Promise<void> {
  await apiClient.post('/auth/logout');
}

export async function logoutAllDevicesApi(): Promise<{ revokedSessions: number }> {
  const response = await apiClient.post<
    ApiSuccessEnvelope<{ message: string; revokedSessions: number }>
  >('/auth/logout-all');
  return { revokedSessions: response.data.data.revokedSessions };
}

export async function fetchCurrentUserApi(): Promise<AuthUser> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ user: AuthUser }>>(
    '/auth/me',
  );
  return response.data.data.user;
}

export async function updateCurrentUserProfileApi(
  payload: UpdateProfilePayload,
): Promise<AuthUser> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ user: AuthUser }>>(
    '/auth/me',
    payload,
  );
  return response.data.data.user;
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const message = error.response?.data?.error?.message;
    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }
  return fallback;
}
