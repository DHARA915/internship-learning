import axios, { type AxiosError } from 'axios';
import { env } from '@/config/env';
import type { ApiErrorBody } from '@/types/api.types';
import { ApiError } from './apiError';

/** Shared axios instance. Module services call this, never axios directly. */
export const httpClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

httpClient.interceptors.response.use(
  (res) => res,
  (error: AxiosError<ApiErrorBody>) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    return Promise.reject(
      status ? ApiError.fromBody(status, body) : new ApiError('Network error. Please check your connection.', 0),
    );
  },
);
