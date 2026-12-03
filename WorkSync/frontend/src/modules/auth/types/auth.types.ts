/** Signed-in user returned by the API (mirrors backend AuthUser). */
export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  /** Employee this login belongs to (null for a system account). */
  employeeId: number | null;
  /** A temporary password is active: the user must set a new one before anything else opens. */
  mustChangePassword: boolean;
}

/** How far a permission reaches, narrowest → widest. */
export type Scope = 'own' | 'direct_reports' | 'all_reports' | 'department' | 'company' | 'all';
export type FieldGroup = 'personal' | 'sensitive';
export type FieldAccess = 'hidden' | 'view' | 'edit';

/** What the user may do (the server enforces it; the UI only hides what isn't allowed). */
export interface AuthAccess {
  roles: { key: string; name: string }[];
  /** Super Admin: everything. */
  all: boolean;
  permissions: Record<string, Scope>;
  fields: Record<FieldGroup, FieldAccess>;
}

export interface Session { user: AuthUser; access: AuthAccess }
export type LoginResponse = Session;
export type MeResponse = Session;
