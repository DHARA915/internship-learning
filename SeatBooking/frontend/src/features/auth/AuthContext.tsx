import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { storage } from '@/lib/storage';
import * as authApi from './api/auth.api';
import type { AuthUser, LoginPayload, LoginResult, RegisterPayload, Role } from './types';

interface AuthContextValue {
  user: AuthUser | null;
  /** Logs in and rejects if the account's role differs from `expectedRole`. */
  login: (payload: LoginPayload, expectedRole: Role) => Promise<AuthUser>;
  /** Creates a normal user account and signs it in. */
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => (storage.getToken() ? storage.getUser<AuthUser>() : null));

  // Re-check the stored token once on load. A 401 is handled by the api client (clears storage, goes to /login).
  useEffect(() => {
    const token = storage.getToken();
    if (!token || authApi.USE_MOCK) return;
    authApi.me()
      .then((fresh) => { storage.save(token, fresh); setUser(fresh); })
      .catch(() => { /* network error: keep the cached user, the next request will tell */ });
  }, []);

  const signIn = useCallback((result: LoginResult) => {
    storage.save(result.accessToken, result.user);
    setUser(result.user);
    return result.user;
  }, []);

  const login = useCallback(async (payload: LoginPayload, expectedRole: Role) => {
    const result = await authApi.login(payload);
    if (result.user.role !== expectedRole) {
      throw new Error(expectedRole === 'admin' ? 'This account is not an admin account' : 'Please use the Admin tab to sign in with this account');
    }
    return signIn(result);
  }, [signIn]);

  const register = useCallback(async (payload: RegisterPayload) => signIn(await authApi.register(payload)), [signIn]);

  const logout = useCallback(async () => {
    // JWTs are stateless: tell the server, but sign out locally whatever it answers
    try { await authApi.logout(); } catch { /* ignore */ }
    storage.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const homePathFor = (role: Role) => (role === 'admin' ? '/admin' : '/events');
