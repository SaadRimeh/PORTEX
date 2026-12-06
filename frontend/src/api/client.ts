import type { ApiErrorPayload } from '../types/api.ts';
import { useAuthStore } from '../stores/auth.ts';

const baseUrl = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ApiError extends Error {
  code: string; status: number; details?: unknown; requestId?: string;
  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error.message); this.name = 'ApiError'; this.code = payload.error.code; this.status = status;
    if (payload.error.details !== undefined) this.details = payload.error.details;
    if (payload.error.requestId !== undefined) this.requestId = payload.error.requestId;
  }
}

let refreshPromise: Promise<boolean> | null = null;
async function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${baseUrl}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) { useAuthStore.getState().clear(); return false; }
        const payload = await response.json() as { data: { accessToken: string; user: Parameters<ReturnType<typeof useAuthStore.getState>['setSession']>[1] } };
        useAuthStore.getState().setSession(payload.data.accessToken, payload.data.user); return true;
      }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers, credentials: 'include' });
  if (response.status === 401 && retry && path !== '/auth/login' && await refreshSession()) return api<T>(path, init, false);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: { code: 'HTTP_ERROR', message: response.statusText } })) as ApiErrorPayload;
    throw new ApiError(response.status, payload);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json() as { data: T };
  return payload.data;
}

export async function initializeSession(): Promise<void> { await refreshSession(); useAuthStore.getState().setInitialized(); }
