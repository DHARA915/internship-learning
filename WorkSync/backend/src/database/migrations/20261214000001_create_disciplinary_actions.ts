import type { Knex } from 'knex';

/**
 * Default grants added with this tab: Reporting Manager edits, deletes and blocks login for direct reports;
 * HR Executive deletes and blocks login for everyone. (The seeder only grants permission keys that are new,
 * and these keys already exist, so the migration adds them; edits made in Roles & Permissions are kept.)
 */
const GRANTS: [role: string, action: string, scope: string][] = [
  ['reporting_manager', 'edit', 'direct_reports'],
  ['reporting_manager', 'delete', 'direct_reports'],
  ['reporting_manager', 'login_block', 'direct_reports'],
  ['hr_executive', 'delete', 'all'],
  ['hr_executive', 'login_block', 'all'],
];

async function grantRows(knex: Knex) {
  const out: { role_id: number; permission_id: number; scope: string }[] = [];
  for (const [role, action, scope] of GRANTS) {
    const roleRow = await knex('roles').where({ key: role }).first('id');
    const permissionRow = await knex('permissions').where({ key: `employee.disciplinary_action.${action}` }).first('id');
    if (roleRow && permissionRow) out.push({ role_id: roleRow.id, permission_id: permissionRow.id, scope });
  }
  return out;
}

/**
 * Employee → Policies & Discipline → Disciplinary Actions: one action (type, description, start date,
 * suspension length, one optional attachment) taken against one or more employees.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('disciplinary_actions', (table) => {
    table.increments('id').primary();
    table.integer('action_type_id').notNullable().references('id').inTable('disciplinary_action_types').onDelete('RESTRICT').index();
    table.string('description', 255).notNullable();
    table.date('start_date').notNullable().index();
    // Suspension length: unit 'days' with days, or unit 'hours' with hours ("HH:MM"); all null for other types.
    table.string('unit_in', 5);
    table.integer('days');
    table.string('hours', 6);
    table.string('attachment_url', 255);
    table.string('attachment_name', 255);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`
    alter table disciplinary_actions add constraint disciplinary_actions_description_not_blank check (length(trim(description)) > 0);
    alter table disciplinary_actions add constraint disciplinary_actions_unit_valid check (unit_in is null or unit_in in ('days', 'hours'));
    alter table disciplinary_actions add constraint disciplinary_actions_days_positive check (days is null or days >= 1);
    alter table disciplinary_actions add constraint disciplinary_actions_hours_format check (hours is null or (hours ~ '^[0-9]{1,3}:[0-5][0-9]$' and hours !~ '^0+:00$'));
    alter table disciplinary_actions add constraint disciplinary_actions_length_matches_unit check (
      (unit_in is null and days is null and hours is null)
      or (unit_in = 'days' and days is not null and hours is null)
      or (unit_in = 'hours' and hours is not null and days is null));
    alter table disciplinary_actions add constraint disciplinary_actions_attachment_pair check ((attachment_url is null) = (attachment_name is null));
  `);

  await knex.schema.createTable('disciplinary_action_employees', (table) => {
    table.integer('action_id').notNullable().references('id').inTable('disciplinary_actions').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    table.primary(['action_id', 'employee_id']);
  });

  // On a fresh database the roles don't exist yet; the seeder grants these from constants/permissions.ts.
  const add = await grantRows(knex);
  if (add.length) await knex('role_permissions').insert(add).onConflict(['role_id', 'permission_id']).ignore();
}

export async function down(knex: Knex): Promise<void> {
  for (const row of await grantRows(knex)) await knex('role_permissions').where({ role_id: row.role_id, permission_id: row.permission_id }).del();
  await knex.schema.dropTableIfExists('disciplinary_action_employees');
  await knex.schema.dropTableIfExists('disciplinary_actions');
}
