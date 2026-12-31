import { tokenStorage } from '../utils/tokenStorage';
import { Platform } from 'react-native';
import {
  ApiErrorPayload,
  Capture,
  DashboardData,
  DefinitionItem,
  Lecture,
  LectureSummary,
  NotificationItem,
  SearchResult,
  ShareLink,
  StructuredNote,
  TranscriptSegment,
  User,
} from '../types';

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

  getLectures: (params?: { q?: string; subject?: string; date?: string; sort?: string }) => {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.subject) query.set('subject', params.subject);
    if (params?.date) query.set('date', params.date);
    if (params?.sort) query.set('sort', params.sort);
    const qs = query.toString();
    return request<{ lectures: Lecture[] }>(`/lectures${qs ? `?${qs}` : ''}`);
  },

  getLecture: (id: string) =>
    request<{
      lecture: Lecture;
      captures: unknown[];
      segments: unknown[];
      notes: unknown | null;
    }>(`/lectures/${id}`),

  createLecture: (payload: {
    title: string;
    subject?: string;
    lecturerName?: string;
    description?: string;
    lectureDate?: string;
    tags?: string[];
  }) =>
    request<{ lecture: Lecture }>('/lectures', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLecture: (
    id: string,
    payload: {
      title?: string;
      subject?: string;
      lecturerName?: string;
      description?: string;
      lectureDate?: string;
      tags?: string[];
    },
  ) =>
    request<{ lecture: Lecture }>(`/lectures/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteLecture: (id: string) =>
    request<void>(`/lectures/${id}`, { method: 'DELETE' }),

  getCaptures: (lectureId: string) =>
    request<{ captures: Capture[] }>(`/lectures/${lectureId}/captures`),

  deleteCapture: (id: string) =>
    request<void>(`/captures/${id}`, { method: 'DELETE' }),

  getCaptureFileUrl: (id: string) => `${API_BASE_URL}/captures/${id}/file`,

  transcribeAudioCapture: (lectureId: string, captureId: string) =>
    request<{ capture: Capture; segments: TranscriptSegment[]; fullText: string }>(
      `/lectures/${lectureId}/captures/${captureId}/transcribe`,
      { method: 'POST' },
    ),

  getTranscript: (lectureId: string) =>
    request<{ segments: TranscriptSegment[]; fullText: string }>(
      `/lectures/${lectureId}/transcript`,
    ),

  saveTranscript: (lectureId: string, text: string) =>
    request<{ segments: TranscriptSegment[]; fullText: string; message: string }>(
      `/lectures/${lectureId}/transcript`,
      {
        method: 'PUT',
        body: JSON.stringify({ text }),
      },
    ),

  runOcrCapture: (lectureId: string, captureId: string) =>
    request<{ capture: Capture; ocrText: string }>(
      `/lectures/${lectureId}/captures/${captureId}/ocr`,
      { method: 'POST' },
    ),

  saveOcrText: (lectureId: string, captureId: string, ocrText: string) =>
    request<{ capture: Capture; message: string }>(
      `/lectures/${lectureId}/captures/${captureId}/ocr`,
      {
        method: 'PUT',
        body: JSON.stringify({ ocrText }),
      },
    ),

  generateNotes: (lectureId: string) =>
    request<{ note: StructuredNote; summary: string; aiUsed: boolean }>(
      `/lectures/${lectureId}/notes/generate`,
      { method: 'POST' },
    ),

  getNotes: (lectureId: string) =>
    request<{ note: StructuredNote | null }>(`/lectures/${lectureId}/notes`),

  saveNotes: (
    lectureId: string,
    payload: {
      title: string;
      contentMarkdown: string;
      keyConcepts?: Array<{ term: string; definition: string }>;
      actionItems?: string[];
    },
  ) =>
    request<{ note: StructuredNote; message: string }>(`/lectures/${lectureId}/notes`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteNotes: (lectureId: string) =>
    request<void>(`/lectures/${lectureId}/notes`, { method: 'DELETE' }),

  getSummaries: (lectureId: string) =>
    request<{ summaries: LectureSummary[] }>(`/lectures/${lectureId}/summaries`),

  generateSummary: (lectureId: string) =>
    request<{ summary: LectureSummary; aiUsed: boolean }>(
      `/lectures/${lectureId}/summaries/generate`,
      { method: 'POST' },
    ),

  getDefinitions: (params?: { q?: string; bookmarked?: boolean; lectureId?: string }) => {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.bookmarked) query.set('bookmarked', 'true');
    if (params?.lectureId) query.set('lectureId', params.lectureId);
    const qs = query.toString();
    return request<{ definitions: DefinitionItem[] }>(`/definitions${qs ? `?${qs}` : ''}`);
  },

  createDefinition: (
    lectureId: string,
    payload: {
      term: string;
      definition: string;
      category?: DefinitionItem['category'];
      isBookmarked?: boolean;
    },
  ) =>
    request<{ definition: DefinitionItem }>(`/lectures/${lectureId}/definitions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDefinition: (
    id: string,
    payload: {
      term?: string;
      definition?: string;
      category?: DefinitionItem['category'];
      isBookmarked?: boolean;
    },
  ) =>
    request<{ definition: DefinitionItem }>(`/definitions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteDefinition: (id: string) =>
    request<void>(`/definitions/${id}`, { method: 'DELETE' }),

  search: (params: { q: string; type?: string; sort?: string }) => {
    const query = new URLSearchParams();
    query.set('q', params.q);
    if (params.type) query.set('type', params.type);
    if (params.sort) query.set('sort', params.sort);
    return request<{ results: SearchResult[] }>(`/search?${query.toString()}`);
  },

  createShareLink: (lectureId: string, expiresInDays?: number) =>
    request<{ share: ShareLink }>(`/lectures/${lectureId}/shares`, {
      method: 'POST',
      body: JSON.stringify(expiresInDays ? { expiresInDays } : {}),
    }),

  getActiveShares: () => request<{ shares: ShareLink[] }>('/shares'),

  revokeShareLink: (id: string) =>
    request<{ message: string }>(`/shares/${id}/revoke`, { method: 'POST' }),

  getSharedLecture: (token: string) =>
    request<{
      lecture: Record<string, unknown>;
      note: Record<string, unknown> | null;
      definitions: Array<{ term: string; definition: string; category: string }>;
      permission: string;
    }>(`/shared/${token}`),

  updateProfile: (payload: {
    displayName: string;
    preferredLanguage?: string;
    accessibilityPrefs?: Record<string, unknown>;
  }) =>
    request<{ user: User; message: string }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/profile/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNotifications: () =>
    request<{ notifications: NotificationItem[] }>('/notifications'),

  markNotificationRead: (id: string) =>
    request<{ message: string }>(`/notifications/${id}/read`, { method: 'POST' }),

  clearNotifications: () =>
    request<void>('/notifications', { method: 'DELETE' }),

  uploadBoardImages: async (
    lectureId: string,
    assets: Array<{ uri: string; name?: string; type?: string }>,
    offsetSeconds = 0,
  ): Promise<{ captures: Capture[] }> => {
    const token = await tokenStorage.getToken();
    const form = new FormData();
    form.append('offsetSeconds', String(offsetSeconds));

    for (let i = 0; i < assets.length; i += 1) {
      const asset = assets[i];
      const name = asset.name ?? `board-${Date.now()}-${i}.jpg`;
      const type = asset.type ?? 'image/jpeg';
      if (Platform.OS === 'web') {
        const blob = await (await fetch(asset.uri)).blob();
        form.append('images', blob, name);
      } else {
        form.append('images', { uri: asset.uri, name, type } as unknown as Blob);
      }
    }

    const res = await fetch(`${API_BASE_URL}/lectures/${lectureId}/captures/image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = (await res.json()) as { captures: Capture[] } & ApiErrorPayload;
    if (!res.ok) {
      throw new Error(data?.error?.message ?? `Image upload failed (${res.status})`);
    }
    return data;
  },

  uploadAudioCapture: async (
    lectureId: string,
    audio: { uri: string; name?: string; type?: string; durationSeconds?: number },
    offsetSeconds = 0,
  ): Promise<{ capture: Capture }> => {
    const token = await tokenStorage.getToken();
    const form = new FormData();
    form.append('offsetSeconds', String(offsetSeconds));
    form.append('durationSeconds', String(audio.durationSeconds ?? 0));

    const name = audio.name ?? `lecture-${Date.now()}.${Platform.OS === 'web' ? 'webm' : 'm4a'}`;
    const type = audio.type ?? (Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a');

    if (Platform.OS === 'web') {
      const blob = await (await fetch(audio.uri)).blob();
      form.append('audio', blob, name);
    } else {
      form.append('audio', { uri: audio.uri, name, type } as unknown as Blob);
    }

    const res = await fetch(`${API_BASE_URL}/lectures/${lectureId}/captures/audio`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = (await res.json()) as { capture: Capture } & ApiErrorPayload;
    if (!res.ok) {
      throw new Error(data?.error?.message ?? `Audio upload failed (${res.status})`);
    }
    return data;
  },
};
