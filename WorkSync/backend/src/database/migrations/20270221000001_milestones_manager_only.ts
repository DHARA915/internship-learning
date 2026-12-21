import type { Knex } from 'knex';

/**
 * Milestones become a planning checkpoint the project's manager handles, the same tier as Project and Task — a plain member only ever
 * views one. `employee` loses `project.milestone.create/edit/delete` (each key already existed, so the access seeder never retrofits a
 * removal); `hr_executive` gains `project.milestone.delete` at "own" (already existed too, just not for this role), matching the delete
 * grant it already holds for Project and Task.
 */
const REMOVE: [role: string, key: string][] = [
  ['employee', 'project.milestone.create'],
  ['employee', 'project.milestone.edit'],
  ['employee', 'project.milestone.delete'],
];
const ADD: [role: string, key: string, scope: string][] = [['hr_executive', 'project.milestone.delete', 'own']];

export async function up(knex: Knex): Promise<void> {
  for (const [role, key] of REMOVE) {
    const roleRow = await knex('roles').where({ key: role }).first('id');
    const permission = await knex('permissions').where({ key }).first('id');
    if (!roleRow || !permission) continue;
    await knex('role_permissions').where({ role_id: roleRow.id, permission_id: permission.id }).delete();
  }
  for (const [role, key, scope] of ADD) {
    const roleRow = await knex('roles').where({ key: role }).first('id');
    const permission = await knex('permissions').where({ key }).first('id');
    if (!roleRow || !permission) continue;
    await knex('role_permissions').insert({ role_id: roleRow.id, permission_id: permission.id, scope }).onConflict(['role_id', 'permission_id']).ignore();
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [role, key] of REMOVE) {
    const roleRow = await knex('roles').where({ key: role }).first('id');
    const permission = await knex('permissions').where({ key }).first('id');
    if (!roleRow || !permission) continue;
    await knex('role_permissions').insert({ role_id: roleRow.id, permission_id: permission.id, scope: 'own' }).onConflict(['role_id', 'permission_id']).ignore();
  }
  for (const [role, key] of ADD.map(([role, key]) => [role, key] as [string, string])) {
    const roleRow = await knex('roles').where({ key: role }).first('id');
    const permission = await knex('permissions').where({ key }).first('id');
    if (!roleRow || !permission) continue;
    await knex('role_permissions').where({ role_id: roleRow.id, permission_id: permission.id }).delete();
  }
}
