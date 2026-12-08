import type { Knex } from 'knex';

/**
 * Work Schedules grants for roles that already exist (a fresh database gets them from the access-control seeder):
 *  - Reporting Manager: assign / edit / delete rotating shifts and work types for the team, change the team's roster
 *  - HR Executive: export the roster
 * Never touches a grant that is already there, so changes made in Roles & permissions stay.
 */
const GRANTS: [role: string, permission: string, scope: string][] = [
  ...['create', 'edit', 'delete'].flatMap((action) => ['rotating_shift', 'rotating_work_type'].map((feature): [string, string, string] => ['reporting_manager', `employee.${feature}.${action}`, 'direct_reports'])),
  ['reporting_manager', 'employee.shift_roster.edit', 'direct_reports'],
  ['hr_executive', 'employee.shift_roster.export', 'all'],
];

export async function up(knex: Knex): Promise<void> {
  for (const [role, permission, scope] of GRANTS) {
    await knex.raw(`insert into role_permissions (role_id, permission_id, scope)
      select r.id, p.id, ? from roles r, permissions p where r.key = ? and p.key = ? on conflict (role_id, permission_id) do nothing`, [scope, role, permission]);
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [role, permission, scope] of GRANTS) {
    await knex.raw(`delete from role_permissions where scope = ? and (role_id, permission_id) in
      (select r.id, p.id from roles r, permissions p where r.key = ? and p.key = ?)`, [scope, role, permission]);
  }
}
