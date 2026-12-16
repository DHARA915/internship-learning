import type { Knex } from 'knex';

const KEYS = ['recruitment.pipeline.view', 'recruitment.pipeline.edit', 'recruitment.candidate.view'];

/**
 * Any employee can now be made a stage manager, so the Employee role holds the pipeline and candidate keys with the "own" scope (they see only the stages they
 * manage, nothing else). The access seeder writes default grants only for new keys, so a database that already has these keys needs this one-off grant.
 * On a database with no roles yet (a fresh install) it does nothing: the seeder writes the defaults.
 */
export async function up(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: 'employee' }).first('id');
  if (!role) return;
  const permissions = await knex('permissions').whereIn('key', KEYS).select('id');
  if (!permissions.length) return;
  await knex('role_permissions')
    .insert(permissions.map((permission: { id: number }) => ({ role_id: role.id, permission_id: permission.id, scope: 'own' })))
    .onConflict(['role_id', 'permission_id']).ignore();
}

export async function down(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: 'employee' }).first('id');
  if (!role) return;
  const permissions = await knex('permissions').whereIn('key', KEYS).select('id');
  await knex('role_permissions').where({ role_id: role.id }).whereIn('permission_id', permissions.map((permission: { id: number }) => permission.id)).delete();
}
