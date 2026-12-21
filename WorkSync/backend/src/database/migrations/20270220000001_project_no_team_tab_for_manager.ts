import type { Knex } from 'knex';

const ROLE = 'reporting_manager';
const KEY = 'project.project.view';

/**
 * Projects drops its "Team" tab (a reporting manager's oversight of their direct reports' projects, an HR-ladder concept that never fit
 * this module — only `project_members` decides who manages what here): `project.project.view` goes back to "own" for every role, the same
 * shape as create/edit/delete. This undoes the "own" → "direct_reports" rescope that `20270218000001_project_permission_drift_fixes.ts`
 * applied (correctly, for the design at the time) — a later migration, not an edit to that already-shared one, since the right design has
 * changed, not the fact that it once needed fixing.
 */
export async function up(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: ROLE }).first('id');
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!role || !permission) return;
  const row = await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).first('scope');
  if (row?.scope === 'direct_reports') {
    await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).update({ scope: 'own' });
  }
}

export async function down(knex: Knex): Promise<void> {
  const role = await knex('roles').where({ key: ROLE }).first('id');
  const permission = await knex('permissions').where({ key: KEY }).first('id');
  if (!role || !permission) return;
  const row = await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).first('scope');
  if (row?.scope === 'own') {
    await knex('role_permissions').where({ role_id: role.id, permission_id: permission.id }).update({ scope: 'direct_reports' });
  }
}
