import bcrypt from 'bcryptjs';
import type { Knex } from 'knex';
import { seed } from '../../../../src/database/seeders/01_admin_user.js';

type NewUser = { username: string; password_hash: string; must_change_password: boolean };

/** Just enough of Knex for the seeder: one `users` table and one `roles` table, both in memory. */
function fakeDatabase(existingAdmin = false) {
  const users: NewUser[] = existingAdmin ? [{ username: 'admin', password_hash: 'kept', must_change_password: false }] : [];
  const userRoles: unknown[] = [];
  const table = (name: string) => ({
    where: () => ({ first: async () => (name === 'roles' || users.length ? { id: 1 } : undefined) }),
    insert: (row: NewUser) => ({ onConflict: () => ({ ignore: async () => { (name === 'users' ? users : userRoles).push(row as never); } }) }),
  });
  return { knex: Object.assign(table, { fn: { now: () => new Date() } }) as unknown as Knex, users, userRoles };
}

describe('the first Super Admin (seeder 01)', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  beforeEach(() => { log.mockClear(); vi.stubEnv('SEED_ADMIN_PASSWORD', ''); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('gets a one-time password that is shown once and must be changed, never "admin"', async () => {
    const { knex, users, userRoles } = fakeDatabase();
    await seed(knex);
    const shown = /One-time password: (\S+)/.exec(String(log.mock.calls[0]?.[0]))?.[1] ?? '';
    expect(shown).toHaveLength(19);
    expect(users).toHaveLength(1);
    expect(users[0]!.must_change_password).toBe(true);
    expect(await bcrypt.compare(shown, users[0]!.password_hash)).toBe(true);
    expect(await bcrypt.compare('admin', users[0]!.password_hash)).toBe(false);
    expect(userRoles).toHaveLength(1);
  });

  it('uses SEED_ADMIN_PASSWORD when it is set, and does not print it', async () => {
    vi.stubEnv('SEED_ADMIN_PASSWORD', 'a long and quiet river');
    const { knex, users } = fakeDatabase();
    await seed(knex);
    expect(await bcrypt.compare('a long and quiet river', users[0]!.password_hash)).toBe(true);
    expect(users[0]!.must_change_password).toBe(false);
    expect(log).not.toHaveBeenCalled();
  });

  it('refuses a weak SEED_ADMIN_PASSWORD and creates nobody', async () => {
    vi.stubEnv('SEED_ADMIN_PASSWORD', 'admin');
    const { knex, users } = fakeDatabase();
    await expect(seed(knex)).rejects.toThrow("SEED_ADMIN_PASSWORD can't be used: Use at least 15 characters");
    expect(users).toHaveLength(0);
  });

  it('never touches an admin who already exists', async () => {
    const { knex, users } = fakeDatabase(true);
    await seed(knex);
    expect(users).toEqual([{ username: 'admin', password_hash: 'kept', must_change_password: false }]);
    expect(log).not.toHaveBeenCalled();
  });
});
