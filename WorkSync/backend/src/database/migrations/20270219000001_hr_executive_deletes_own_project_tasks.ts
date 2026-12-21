import type { Knex } from 'knex';

const ROLE = 'hr_executive';
const KEY = 'project.task.delete';

/**
 * Standard practice, the same reasoning as `20270217000001_hr_executive_deletes_own_project.ts`: a project's own manager deletes its
 * tasks too, whoever they are — an HR executive who creates a project is no exception. `project.task.delete` already existed in the
 * catalog (reporting manager and HR manager already held it), so the access seeder never retrofits this one-off grant on its own.
 */
export async function up(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: ROLE }).first('id');
  if (!role) return;
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!permission) return;
  await knex('role_permissions').insert({ role_id: role.id, permission_id: permission.id, scope: 'own' }).onConflict(['role_id', 'permission_id']).ignore();
}

export async function down(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: ROLE }).first('id');
  if (!role) return;
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!permission) return;
  await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).delete();
}
