/** A login account as listed in Settings → Users & logins (never includes the password hash). */
export interface Account {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  employee_id: number | null;
  badge_id: string | null;
  photo_url: string | null;
  job_position: string | null;
  is_active: boolean;
  must_change_password: boolean;
  locked: boolean;
  last_login_at: string | null;
  created_at: string;
  /** Roles assigned by hand; automatic roles (Employee, Reporting Manager) are not listed. */
  roles: { id: number; key: string; name: string }[];
  /** Holds the automatic Reporting Manager role (an active employee reports to them). */
  is_reporting_manager: boolean;
}

export type AccountStatus = 'active' | 'inactive' | 'locked';
export interface AccountListParams { search?: string; status?: AccountStatus; page: number; per_page: number }
export interface AccountPage { data: Account[]; total: number; page: number; per_page: number }

/** An active employee without a login yet. */
export interface AccountCandidate { id: number; badge_id: string | null; photo_url: string | null; name: string; email?: string | null }

/** A role that can be assigned by hand; `assignable` is false when it holds permissions the viewer lacks. */
export interface AssignableRole { id: number; key: string; name: string; description: string | null; grants_all: boolean; assignable: boolean }

/** Shown once after creating a login or resetting a password. */
export interface TemporaryPassword { temporary_password: string; expires_in_hours: number }
export interface CreateAccountInput { employee_id: number; username?: string; role_ids: number[] }
