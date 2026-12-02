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
