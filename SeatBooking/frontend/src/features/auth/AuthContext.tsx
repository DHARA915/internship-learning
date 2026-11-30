import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { storage } from '@/lib/storage';
import { login as loginRequest } from './api/auth.api';
import type { AuthUser, LoginPayload, Role } from './types';

interface AuthContextValue {
  user: AuthUser | null;
  /** Logs in and rejects if the account's role differs from `expectedRole`. */
  login: (payload: LoginPayload, expectedRole: Role) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => (storage.getToken() ? storage.getUser<AuthUser>() : null));

  const login = useCallback(async (payload: LoginPayload, expectedRole: Role) => {
    const result = await loginRequest(payload);
    if (result.user.role !== expectedRole) {
      throw new Error(expectedRole === 'admin' ? 'This account is not an admin account' : 'Please use the admin tab to sign in with this account');
    }
    storage.save(result.accessToken, result.user);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(() => { storage.clear(); setUser(null); }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const homePathFor = (role: Role) => (role === 'admin' ? '/admin' : '/events');
