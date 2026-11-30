export type Role = 'admin' | 'user';

/** Row as stored in the database. */
export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active: boolean;
  created_at: Date;
}

/** Safe shape sent to clients (never includes the password hash). */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export const toPublicUser = (u: UserRow): PublicUser => ({ id: u.id, name: u.name, email: u.email, role: u.role });
