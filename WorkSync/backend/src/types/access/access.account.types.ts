/** One login account as shown in Users & Access. Never includes the password hash. */
export interface AccountListItem {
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
  /** Roles assigned by hand (automatic roles are not listed here). */
  roles: { id: number; key: string; name: string }[];
  /** Holds the automatic Reporting Manager role (an active employee reports to them). */
  is_reporting_manager: boolean;
}

/** A login in the list, with whether the viewer may manage it (roles, password, sessions, active): never their own, nor that of someone at or above them in HR. */
export type AccountWithCan = AccountListItem & { can: { manage: boolean } };

export interface AccountQuery { search?: string; status?: 'active' | 'inactive' | 'locked'; page: number; per_page: number }
