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
