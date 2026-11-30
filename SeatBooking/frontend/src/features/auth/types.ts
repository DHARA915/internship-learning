export type Role = 'admin' | 'user';
export interface AuthUser { id: string; name: string; email: string; role: Role }
export interface LoginPayload { email: string; password: string }
export interface LoginResult { user: AuthUser; accessToken: string }
