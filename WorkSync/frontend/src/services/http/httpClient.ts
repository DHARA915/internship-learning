import axios, { type AxiosError } from 'axios';
import { env } from '@/config/env';
import type { ApiErrorBody } from '@/types/api.types';
import { ApiError } from './apiError';

const DEFAULT_TIMEOUT_MS = 20_000;
// A file upload can legitimately take longer than an ordinary JSON call, especially on a slow connection; the default
// timeout was cutting those off mid-upload and then blaming "your connection" for what was really just too short a limit.
const UPLOAD_TIMEOUT_MS = 120_000;

/** Shared axios instance. Module services call this, never axios directly. */
export const httpClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
  withCredentials: true, // send the httpOnly session cookie
  headers: { 'Content-Type': 'application/json' },
});

/** A file upload (FormData body) gets the longer timeout automatically, unless a call already asked for a specific one. */
httpClient.interceptors.request.use((config) => {
  if (config.data instanceof FormData && config.timeout === DEFAULT_TIMEOUT_MS) config.timeout = UPLOAD_TIMEOUT_MS;
  return config;
});

/** Called when any request (except the session check itself) returns 401 — e.g. the session expired. */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (callback: (() => void) | null) => { onUnauthorized = callback; };

/** Called when the server says a temporary password must be replaced first (403 PASSWORD_CHANGE_REQUIRED). */
let onPasswordChangeRequired: (() => void) | null = null;
export const setPasswordChangeHandler = (callback: (() => void) | null) => { onPasswordChangeRequired = callback; };

httpClient.interceptors.response.use(
  (res) => res,
  (error: AxiosError<ApiErrorBody>) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    if (status === 401 && !error.config?.url?.startsWith('/auth/')) onUnauthorized?.();
    if (status === 403 && body?.code === 'PASSWORD_CHANGE_REQUIRED') onPasswordChangeRequired?.();
    if (status) return Promise.reject(ApiError.fromBody(status, body));
    // No response came back at all: say why, rather than blaming "your connection" for a timeout or a cancelled request.
    const message = error.code === 'ECONNABORTED'
      ? 'This is taking longer than expected. Check your connection and try again.'
      : 'Network error. Please check your connection.';
    return Promise.reject(new ApiError(message, 0));
  },
);
