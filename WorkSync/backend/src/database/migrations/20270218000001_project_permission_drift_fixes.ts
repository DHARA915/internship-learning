import type { Knex } from 'knex';

/**
 * Three defaults changed since the Project module's permissions were first written, each time for an already-existing key, so the access
 * seeder (which only ever fills in a role's *missing* grants) never applied them to a database that already had Project rows:
 *  1. `project.dashboard.view` gained an "own" grant for `employee` and `reporting_manager` (own work, plus a Team tab for a manager) —
 *     before that it was HR-only, so these two roles have no Dashboard access at all on an un-migrated database.
 *  2. `employee` lost `project.task.create` when task creation was narrowed to a project's own manager — a plain employee who could
 *     once create a task (and so saw a Team Tasks tab they should never have had) still can, on an un-migrated database.
 *  3. `reporting_manager`'s `project.project.view` moved from "own" to "direct_reports" (their Team tab shows their reports' projects, not
 *     just the ones they personally manage) — an un-migrated database still has it as "own", so that tab shows nothing extra.
 * This fixes all three, each guarded so it only touches a role/permission pair actually in this state. `role_permissions` has a composite
 * key (role_id, permission_id), no surrogate id.
 */
const ADD: [role: string, key: string, scope: string][] = [
  ['employee', 'project.dashboard.view', 'own'],
  ['reporting_manager', 'project.dashboard.view', 'own'],
];
const REMOVE: [role: string, key: string][] = [['employee', 'project.task.create']];
const RESCOPE: [role: string, key: string, from: string, to: string][] = [['reporting_manager', 'project.project.view', 'own', 'direct_reports']];

async function ids(knex: Knex, role: string, key: string) {
  const roleRow = await knex('roles').where({ key: role }).first('id');
  const permission = await knex('permissions').where({ key }).first('id');
  if (!roleRow || !permission) return null;
  return { roleId: roleRow.id as number, permissionId: permission.id as number };
}

async function currentScope(knex: Knex, roleId: number, permissionId: number) {
  const row = await knex('role_permissions').where({ role_id: roleId, permission_id: permissionId }).first('scope');
  return (row?.scope as string | undefined) ?? null;
}

export async function up(knex: Knex): Promise<void> {
  for (const [role, key, scope] of ADD) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    await knex('role_permissions').insert({ role_id: found.roleId, permission_id: found.permissionId, scope }).onConflict(['role_id', 'permission_id']).ignore();
  }
  for (const [role, key] of REMOVE) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    await knex('role_permissions').where({ role_id: found.roleId, permission_id: found.permissionId }).delete();
  }
  for (const [role, key, from, to] of RESCOPE) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    if ((await currentScope(knex, found.roleId, found.permissionId)) === from) {
      await knex('role_permissions').where({ role_id: found.roleId, permission_id: found.permissionId }).update({ scope: to });
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [role, key] of ADD.map(([role, key]) => [role, key] as [string, string])) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    await knex('role_permissions').where({ role_id: found.roleId, permission_id: found.permissionId }).delete();
  }
  for (const [role, key] of REMOVE) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    await knex('role_permissions').insert({ role_id: found.roleId, permission_id: found.permissionId, scope: 'own' }).onConflict(['role_id', 'permission_id']).ignore();
  }
  for (const [role, key, from, to] of RESCOPE) {
    const found = await ids(knex, role, key);
    if (!found) continue;
    if ((await currentScope(knex, found.roleId, found.permissionId)) === to) {
      await knex('role_permissions').where({ role_id: found.roleId, permission_id: found.permissionId }).update({ scope: from });
    }
  }
}
