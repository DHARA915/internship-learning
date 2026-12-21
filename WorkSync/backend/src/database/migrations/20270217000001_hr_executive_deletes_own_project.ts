import type { Knex } from 'knex';

const KEY = 'project.project.delete';

/**
 * Standard practice: a project's own manager deletes it, whoever they are — an HR executive who created a project is no exception. The
 * access seeder writes default grants only for new keys, so a database that already has this key needs this one-off grant ("own" scope,
 * the same shape as the reporting manager and HR manager already hold). On a database with no roles yet (a fresh install) it does
 * nothing: the seeder writes the defaults.
 */
export async function up(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: 'hr_executive' }).first('id');
  if (!role) return;
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!permission) return;
  await knex('role_permissions').insert({ role_id: role.id, permission_id: permission.id, scope: 'own' }).onConflict(['role_id', 'permission_id']).ignore();
}

export async function down(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: 'hr_executive' }).first('id');
  if (!role) return;
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!permission) return;
  await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).delete();
}
