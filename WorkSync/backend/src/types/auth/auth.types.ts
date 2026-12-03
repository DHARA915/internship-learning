import type { FieldAccess, FieldGroup, Scope } from '../../constants/permissions.js';

/** Signed-in user (never includes the password hash). */
export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  /** The employee this login belongs to (null for a system account such as the first Super Admin). */
  employeeId: number | null;
  /** True after HR issued a temporary password: nothing else opens until it is replaced. */
  mustChangePassword: boolean;
}

/** What the client needs to show or hide features (the server still checks every request). */
export interface AuthAccess {
  roles: { key: string; name: string }[];
  all: boolean;
  permissions: Record<string, Scope>;
  fields: Record<FieldGroup, FieldAccess>;
}

/** Payload stored inside the session token. */
export interface TokenPayload {
  sub: string; // user id
  /** users.session_version when issued; bumping it signs out every older session. */
  sv: number;
}
