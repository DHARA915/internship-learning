import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { LoginFormValues } from '../schemas/login.schema';
import type { ChangePasswordValues } from '../schemas/changePassword.schema';
import type { LoginResponse, MeResponse, Session } from '../types/auth.types';

/** Auth API calls (no React here). */
export const authService = {
  async login(values: LoginFormValues): Promise<Session> {
    const { data } = await httpClient.post<LoginResponse>(endpoints.auth.login, values);
    return data;
  },
  async logout(): Promise<void> {
    await httpClient.post(endpoints.auth.logout);
  },
  async me(): Promise<Session> {
    const { data } = await httpClient.get<MeResponse>(endpoints.auth.me);
    return data;
  },
  async changePassword({ current_password, new_password }: ChangePasswordValues): Promise<void> {
    await httpClient.post(endpoints.auth.changePassword, { current_password, new_password });
  },
  /** Ends every other session; this device stays signed in. */
  async revokeSessions(): Promise<void> {
    await httpClient.post(endpoints.auth.revokeSessions);
  },
};
