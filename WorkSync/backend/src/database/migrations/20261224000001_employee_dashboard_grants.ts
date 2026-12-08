import type { Knex } from 'knex';

/**
 * Employee → Dashboard. The scope of `employee.dashboard.view` decides which dashboard a person gets:
 * all = company, a team scope = their reports, own = personal. A fresh database gets these from the access-control
 * seeder; this adds them to existing roles. Never touches a grant that is already there.
 */
const GRANTS: [role: string, scope: string][] = [['employee', 'own'], ['reporting_manager', 'direct_reports'], ['hr_executive', 'all']];

export async function up(knex: Knex): Promise<void> {
  // The permission itself (the seeder keeps it in step afterwards).
  await knex.raw(`insert into permissions (key, module, feature, action, label)
    values ('employee.dashboard.view', 'employee', 'dashboard', 'view', 'Employee Dashboard (scope: all = company, team = your reports, own = personal)')
    on conflict (key) do nothing`);
  for (const [role, scope] of GRANTS) {
    await knex.raw(`insert into role_permissions (role_id, permission_id, scope)
      select r.id, p.id, ? from roles r, permissions p where r.key = ? and p.key = 'employee.dashboard.view' on conflict (role_id, permission_id) do nothing`, [scope, role]);
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`delete from role_permissions where permission_id in (select id from permissions where key = 'employee.dashboard.view')`);
  await knex.raw(`delete from permissions where key = 'employee.dashboard.view'`);
}
