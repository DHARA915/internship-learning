import { db } from '../../config/database.js';
import type { UserRecord } from '../../types/auth/auth.user.types.js';

/** Data access for the `users` table. Only repositories talk to the database. */
export const userRepository = {
  findByUsername(username: string): Promise<UserRecord | undefined> {
    return db<UserRecord>('users').whereRaw('lower(username) = lower(?)', [username]).first();
  },

  findById(id: number): Promise<UserRecord | undefined> {
    return db<UserRecord>('users').where({ id }).first();
  },

  async touchLastLogin(id: number): Promise<void> {
    await db('users').where({ id }).update({ last_login_at: db.fn.now() });
  },
};
