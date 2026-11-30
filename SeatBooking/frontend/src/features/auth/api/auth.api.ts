import { api, ApiError } from '@/api/client';
import type { LoginPayload, LoginResult, AuthUser } from '../types';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK_AUTH !== 'false';

// Demo accounts, mirrored by the backend seed script later.
export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@seatbook.com', password: 'Admin@123' },
  user: { email: 'user@seatbook.com', password: 'User@123' },
};

const MOCK_USERS: (AuthUser & { password: string })[] = [
  { id: '1', name: 'Admin', email: DEMO_ACCOUNTS.admin.email, password: DEMO_ACCOUNTS.admin.password, role: 'admin' },
  { id: '2', name: 'Aarav Shah', email: DEMO_ACCOUNTS.user.email, password: DEMO_ACCOUNTS.user.password, role: 'user' },
];

export async function login(payload: LoginPayload): Promise<LoginResult> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 400));
    const found = MOCK_USERS.find((u) => u.email === payload.email.toLowerCase() && u.password === payload.password);
    if (!found) throw new ApiError('Invalid email or password', 401);
    const { password: _pw, ...user } = found;
    return { user, accessToken: `mock-token-${user.id}` };
  }
  const { data } = await api.post<LoginResult>('/auth/login', payload);
  return data;
}
