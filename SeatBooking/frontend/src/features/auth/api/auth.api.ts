import { api, ApiError } from '@/api/client';
import type { AuthUser, LoginPayload, LoginResult, RegisterPayload } from '../types';

/** Real backend by default. Set VITE_USE_MOCK_AUTH=true to try the UI without a backend. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK_AUTH === 'true';

// Demo accounts, the same ones the backend seed script creates.
export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@seatbook.com', password: 'Admin@123' },
  user: { email: 'user@seatbook.com', password: 'User@123' },
};

/* ---------- mock backend (only when VITE_USE_MOCK_AUTH=true) ---------- */

const MOCK_USERS: (AuthUser & { password: string })[] = [
  { id: '1', name: 'Admin', email: DEMO_ACCOUNTS.admin.email, password: DEMO_ACCOUNTS.admin.password, role: 'admin' },
  { id: '2', name: 'Aarav Shah', email: DEMO_ACCOUNTS.user.email, password: DEMO_ACCOUNTS.user.password, role: 'user' },
];
const delay = () => new Promise((r) => setTimeout(r, 400));
const strip = ({ password: _pw, ...user }: AuthUser & { password: string }): AuthUser => user;

/* ---------- API: /api/auth/* ---------- */

export async function login(payload: LoginPayload): Promise<LoginResult> {
  if (USE_MOCK) {
    await delay();
    const found = MOCK_USERS.find((u) => u.email === payload.email.toLowerCase() && u.password === payload.password);
    if (!found) throw new ApiError('Invalid email or password', 401);
    return { user: strip(found), accessToken: `mock-token-${found.id}` };
  }
  const { data } = await api.post<LoginResult>('/auth/login', payload);
  return data;
}

/** Public sign-up. The backend always creates a `user` account. */
export async function register(payload: RegisterPayload): Promise<LoginResult> {
  if (USE_MOCK) {
    await delay();
    const email = payload.email.trim().toLowerCase();
    if (MOCK_USERS.some((u) => u.email === email)) throw new ApiError('An account with this email already exists', 409);
    const created = { id: String(MOCK_USERS.length + 1), name: payload.name.trim(), email, password: payload.password, role: 'user' as const };
    MOCK_USERS.push(created);
    return { user: strip(created), accessToken: `mock-token-${created.id}` };
  }
  const { data } = await api.post<LoginResult>('/auth/register', payload);
  return data;
}

/** Current user for the stored token (role or name may have changed since login). */
export async function me(): Promise<AuthUser> {
  if (USE_MOCK) throw new Error('me() is not used in mock mode');
  const { data } = await api.get<{ user: AuthUser }>('/auth/me');
  return data.user;
}

export async function logout(): Promise<void> {
  if (USE_MOCK) return;
  await api.post('/auth/logout');
}
