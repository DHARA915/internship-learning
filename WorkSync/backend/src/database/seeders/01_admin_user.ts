import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';
import { BCRYPT_COST } from '../../constants/auth.js';
import { generateTemporaryPassword, passwordProblem } from '../../utils/password.js';

/**
 * The first Super Admin (username "admin"). Its password is never written in the code, because the repository is public: it comes from
 * SEED_ADMIN_PASSWORD, or a one-time password is made, shown once in the terminal and replaced at the first sign-in.
 * An admin who already exists keeps their password.
 */
export async function seed(knex: Knex): Promise<void> {
  if (!(await knex('users').where({ username: 'admin' }).first('id'))) {
    const chosenPassword = process.env.SEED_ADMIN_PASSWORD || null;
    const problem = chosenPassword && passwordProblem(chosenPassword, ['admin', 'admin@worksync.local']);
    if (problem) throw new Error(`SEED_ADMIN_PASSWORD can't be used: ${problem}`);
    const password = chosenPassword ?? generateTemporaryPassword();
    await knex('users')
      .insert({
        username: 'admin', email: 'admin@worksync.local', full_name: 'Admin', password_hash: await bcrypt.hash(password, BCRYPT_COST),
        password_changed_at: knex.fn.now(), must_change_password: !chosenPassword,
      })
      .onConflict('username')
      .ignore();
    // eslint-disable-next-line no-console
    if (!chosenPassword) console.log(`\nSuper Admin created. Username: admin   One-time password: ${password}\nIt is shown only now. You will be asked for a new password at the first sign-in.\n`);
  }
  const [user, role] = await Promise.all([knex('users').where({ username: 'admin' }).first('id'), knex('roles').where({ key: 'super_admin' }).first('id')]);
  if (user && role) await knex('user_roles').insert({ user_id: user.id, role_id: role.id }).onConflict(['user_id', 'role_id']).ignore();
}
