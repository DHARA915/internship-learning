import { db } from '../../config/database.js';
import { loginBlockedSql } from '../employee/employee.disciplinary.repository.js';
import type { UserRecord } from '../../types/auth/auth.user.types.js';

/** Every column, plus whether a disciplinary action blocks the user's login right now. */
const WITH_BLOCK = () => ['users.*', db.raw(`(users.employee_id is not null and ${loginBlockedSql('users.employee_id')}) as login_blocked`)];

/** Data access for the `users` table. Only repositories talk to the database. */
export const userRepository = {
  /** Login accepts the username or the email (case-insensitive). */
  findByLogin(login: string): Promise<UserRecord | undefined> {
    return db<UserRecord>('users').whereRaw('lower(username) = lower(?)', [login]).orWhereRaw('lower(email) = lower(?)', [login]).first(...WITH_BLOCK());
  },

  findById(id: number): Promise<UserRecord | undefined> {
    return db<UserRecord>('users').where({ id }).first(...WITH_BLOCK());
  },

  /** Successful sign-in: clears failed attempts. */
  async recordLogin(id: number): Promise<void> {
    await db('users').where({ id }).update({ last_login_at: db.fn.now(), failed_logins: 0, locked_until: null });
  },

  /** Failed sign-in: counts it, and locks the account once `max` is reached. Returns true when it locked. */
  async recordFailedLogin(id: number, max: number, lockMinutes: number): Promise<boolean> {
    const [row] = await db('users').where({ id }).update({
      failed_logins: db.raw('case when failed_logins + 1 >= ? then 0 else failed_logins + 1 end', [max]),
      locked_until: db.raw("case when failed_logins + 1 >= ? then now() + (? || ' minutes')::interval else locked_until end", [max, lockMinutes]),
    }).returning(['failed_logins', 'locked_until']);
    return !!row && row.failed_logins === 0 && !!row.locked_until && new Date(row.locked_until) > new Date();
  },

  /** New password hash; ends every other session (session_version + 1). Returns the new session version. */
  async setPassword(id: number, hash: string, opts: { mustChange: boolean; tempExpiresAt: Date | null }): Promise<number> {
    const [row] = await db('users').where({ id }).update({
      password_hash: hash, must_change_password: opts.mustChange, temp_password_expires_at: opts.tempExpiresAt,
      password_changed_at: db.fn.now(), failed_logins: 0, locked_until: null,
      session_version: db.raw('session_version + 1'), updated_at: db.fn.now(),
    }).returning('session_version');
    return row.session_version as number;
  },

  /** Whether this token (by its fingerprint) was signed out. */
  async isTokenRevoked(tokenHash: string): Promise<boolean> {
    return !!(await db('revoked_tokens').where({ token_hash: tokenHash }).first('token_hash'));
  },

  /** Signs out one token (by its fingerprint) until it would have expired, and forgets the ones that have expired since. */
  async revokeToken(tokenHash: string, expiresAt: Date): Promise<void> {
    await db('revoked_tokens').where('expires_at', '<', db.fn.now()).delete();
    await db('revoked_tokens').insert({ token_hash: tokenHash, expires_at: expiresAt }).onConflict('token_hash').ignore();
  },

  /** Signs out every session of the user. Returns the new session version. */
  async bumpSessionVersion(id: number): Promise<number> {
    const [row] = await db('users').where({ id }).update({ session_version: db.raw('session_version + 1'), updated_at: db.fn.now() }).returning('session_version');
    return row.session_version as number;
  },
};
