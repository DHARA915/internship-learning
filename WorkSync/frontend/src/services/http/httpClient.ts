import axios, { type AxiosError } from 'axios';
import { env } from '@/config/env';
import type { ApiErrorBody } from '@/types/api.types';
import { ApiError } from './apiError';

/** Shared axios instance. Module services call this, never axios directly. */
export const httpClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: 20_000,
  withCredentials: true, // send the httpOnly session cookie
  headers: { 'Content-Type': 'application/json' },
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
    return Promise.reject(
      status ? ApiError.fromBody(status, body) : new ApiError('Network error. Please check your connection.', 0),
    );
  },
);
