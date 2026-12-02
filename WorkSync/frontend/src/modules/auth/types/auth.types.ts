/** Signed-in user returned by the API (mirrors backend AuthUser). */
export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  role: string;
}

export interface LoginResponse { user: AuthUser }
export interface MeResponse { user: AuthUser }
