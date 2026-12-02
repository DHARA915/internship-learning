/** Row in the `users` table. */
export interface UserRecord {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  password_hash: string;
  role: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/** User as exposed to the client (never includes the password hash). */
export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  role: string;
}

/** Payload stored inside the session token. */
export interface TokenPayload {
  sub: string; // user id
}
