import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { LoginFormValues } from '../schemas/login.schema';
import type { AuthUser, LoginResponse, MeResponse } from '../types/auth.types';

/** Auth API calls (no React here). */
export const authService = {
  async login(values: LoginFormValues): Promise<AuthUser> {
    const { data } = await httpClient.post<LoginResponse>(endpoints.auth.login, values);
    return data.user;
  },
  async logout(): Promise<void> {
    await httpClient.post(endpoints.auth.logout);
  },
  async me(): Promise<AuthUser> {
    const { data } = await httpClient.get<MeResponse>(endpoints.auth.me);
    return data.user;
  },
};
