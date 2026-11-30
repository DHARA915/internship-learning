import axios, { AxiosError } from 'axios';
import { storage } from '@/lib/storage';

export class ApiError extends Error {
  constructor(message: string, public status?: number, public details?: unknown) { super(message); }
}

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '/api', timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = storage.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ message?: string; details?: unknown }>) => {
    const status = error.response?.status;
    // a wrong password on login/register is a normal form error, not an expired session
    if (status === 401 && !/\/auth\/(login|register)/.test(error.config?.url ?? '')) {
      storage.clear();
      if (!['/login', '/register'].includes(location.pathname)) location.assign('/login');
    }
    return Promise.reject(new ApiError(error.response?.data?.message ?? error.message ?? 'Network error', status, error.response?.data?.details));
  },
);
