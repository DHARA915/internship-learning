import bcrypt from 'bcryptjs';
import type { UserRecord } from '../../src/types/auth/auth.user.types.js';

/** Admin user whose password is "admin" (low bcrypt cost to keep tests fast). */
export const adminUser = (overrides: Partial<UserRecord> = {}): UserRecord => ({
  id: 1,
  username: 'admin',
  email: 'admin@worksync.local',
  full_name: 'Admin',
  password_hash: bcrypt.hashSync('admin', 4),
  role: 'admin',
  is_active: true,
  last_login_at: null,
  created_at: new Date(),
  updated_at: new Date(),
  ...overrides,
});
