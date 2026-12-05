/** Row in the `users` table. */
export interface UserRecord {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  password_hash: string;
  employee_id: number | null;
  is_active: boolean;
  must_change_password: boolean;
  temp_password_expires_at: Date | null;
  session_version: number;
  password_changed_at: Date | null;
  failed_logins: number;
  locked_until: Date | null;
  /** A disciplinary action (suspension, dismissal) blocks sign-in right now. */
  login_blocked?: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
