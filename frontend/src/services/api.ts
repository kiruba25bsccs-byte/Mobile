import { tokenStorage } from '../utils/tokenStorage';
import { ApiErrorPayload, DashboardData, Lecture, User } from '../types';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api';

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await tokenStorage.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json()) as T & ApiErrorPayload;

  if (!response.ok) {
    throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  health: () =>
    request<{ status: string; environment: string; openaiConfigured: boolean }>('/health'),

  register: (payload: { email: string; password: string; displayName: string }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),

  forgotPassword: (email: string) =>
    request<{ message: string; devResetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { token: string; newPassword: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDashboard: () => request<DashboardData>('/dashboard'),

  getLectures: () => request<{ lectures: Lecture[] }>('/lectures'),

  createLecture: (payload: { title: string; tags?: string[] }) =>
    request<{ lecture: Lecture }>('/lectures', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteLecture: (id: string) =>
    request<void>(`/lectures/${id}`, { method: 'DELETE' }),
};
