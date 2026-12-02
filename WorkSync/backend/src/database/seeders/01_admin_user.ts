import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

/**
 * Development admin account: username "admin", password "admin".
 * Idempotent (skips if the user exists). Change the password before any real deployment.
 */
export async function seed(knex: Knex): Promise<void> {
  const password_hash = await bcrypt.hash('admin', 12);
  await knex('users')
    .insert({ username: 'admin', email: 'admin@worksync.local', full_name: 'Admin', password_hash, role: 'admin' })
    .onConflict('username')
    .ignore();
}
