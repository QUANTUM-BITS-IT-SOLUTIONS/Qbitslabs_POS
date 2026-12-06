// Centralized API client for the Qbitslabs backend.
// Base URL comes from VITE_API_URL (e.g. http://localhost:3000/api/v1).

import { useDataStore } from '@/stores/dataStore';

export const API_URL: string | undefined = import.meta.env.VITE_API_URL;
export const API_ENABLED = Boolean(API_URL);

// SECURITY: Tokens are now stored in memory only, not localStorage
// This prevents XSS attacks from accessing tokens
// In production, tokens should be set as HTTP-only cookies by the backend

let accessToken: string | null = null;
let refreshToken: string | null = null;
let csrfToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}
export function getRefreshToken(): string | null {
  return refreshToken;
}
export function getCsrfToken(): string | null {
  return csrfToken;
}
export function setTokens(access: string, refresh: string, csrf?: string) {
  accessToken = access;
  refreshToken = refresh;
  if (csrf) csrfToken = csrf;
}
export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  csrfToken = null;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
    message?: string,
  ) {
    super(message ?? `API error ${status}`);
  }
}

interface Envelope<T> {
  data: T;
  meta?: { total: number; page: number; pageSize: number };
}

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken || !API_URL) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const env = (await res.json()) as Envelope<{ accessToken: string; refreshToken: string }>;
    setTokens(env.data.accessToken, env.data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<{ data: T; meta?: { total: number; page: number; pageSize: number } }> {
  if (!API_URL) throw new ApiError(0, null, 'API is not configured (VITE_API_URL unset)');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  
  // Add CSRF token for state-changing requests
  const csrf = getCsrfToken();
  if (csrf && options.method && options.method !== 'GET') {
    headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401 && retry) {
    refreshing ??= tryRefresh().finally(() => {
      refreshing = null;
    });
    if (await refreshing) return request<T>(path, options, false);
    clearTokens();
  }

  const text = await res.text();
  const body = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: unknown }).message)
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, body, msg);
  }
  const env = body as Envelope<T>;
  if (options.method && options.method !== 'GET') {
    useDataStore.getState().bump();
  }
  return { data: env.data, meta: env.meta };
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}
