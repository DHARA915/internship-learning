import type { Knex } from 'knex';

/**
 * Document Requests permissions (a fresh database gets the same from the access-control seeder):
 * - new actions: edit (change a request) and upload (send / replace / remove the file of an item);
 * - Employee: upload their own documents;
 * - Reporting Manager: no longer sees the team's documents (only their own, through the Employee role);
 * - HR Executive: view, create and edit, but not approve;
 * - HR Manager: everything, including the new actions.
 * Changes nothing for a role or permission that isn't there.
 */
const NEW: [key: string, action: string][] = [['employee.document_request.edit', 'edit'], ['employee.document_request.upload', 'upload']];
const GRANTS: [role: string, key: string, scope: string][] = [
  ['employee', 'employee.document_request.upload', 'own'],
  ['hr_executive', 'employee.document_request.edit', 'all'],
  ['hr_manager', 'employee.document_request.edit', 'all'],
  ['hr_manager', 'employee.document_request.upload', 'all'],
];
const REVOKE: [role: string, key: string, scope: string][] = [
  ['reporting_manager', 'employee.document_request.view', 'direct_reports'],
  ['hr_executive', 'employee.document_request.approve', 'all'],
];

const grant = (knex: Knex, [role, key, scope]: [string, string, string]) => knex.raw(
  `insert into role_permissions (role_id, permission_id, scope) select r.id, p.id, ? from roles r, permissions p where r.key = ? and p.key = ?
   on conflict (role_id, permission_id) do nothing`, [scope, role, key]);
const revoke = (knex: Knex, [role, key]: [string, string, string]) => knex.raw(
  'delete from role_permissions where (role_id, permission_id) in (select r.id, p.id from roles r, permissions p where r.key = ? and p.key = ?)', [role, key]);

export async function up(knex: Knex): Promise<void> {
  for (const [key, action] of NEW) {
    await knex('permissions').insert({ key, module: 'employee', feature: 'document_request', action, label: 'Document Requests' }).onConflict('key').ignore();
  }
  for (const currentGrant of GRANTS) await grant(knex, currentGrant);
  for (const revocation of REVOKE) await revoke(knex, revocation);
}

export async function down(knex: Knex): Promise<void> {
  for (const revocation of REVOKE) await grant(knex, revocation);
  await knex('permissions').whereIn('key', NEW.map(([key]) => key)).del();
}
