import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

/**
 * Development Super Admin: username "admin", password "admin".
 * Idempotent (skips if the user exists). Never run seeders against production data.
 */
export async function seed(knex: Knex): Promise<void> {
  const password_hash = await bcrypt.hash('admin', 12);
  await knex('users')
    .insert({ username: 'admin', email: 'admin@worksync.local', full_name: 'Admin', password_hash, password_changed_at: knex.fn.now() })
    .onConflict('username')
    .ignore();
  const [user, role] = await Promise.all([knex('users').where({ username: 'admin' }).first('id'), knex('roles').where({ key: 'super_admin' }).first('id')]);
  if (user && role) await knex('user_roles').insert({ user_id: user.id, role_id: role.id }).onConflict(['user_id', 'role_id']).ignore();
}
