import type { Knex } from 'knex';

/** Foreign keys that point at the organization tables, with the rule they had before this migration. */
const REFS: [table: string, column: string, target: string, before: 'SET NULL' | 'CASCADE'][] = [
  ['job_positions', 'department_id', 'departments', 'SET NULL'],
  ['job_roles', 'job_position_id', 'job_positions', 'CASCADE'],
  ['employee_work_info', 'company_id', 'companies', 'SET NULL'],
  ['employee_work_info', 'department_id', 'departments', 'SET NULL'],
  ['employee_work_info', 'job_position_id', 'job_positions', 'SET NULL'],
  ['employee_work_info', 'job_role_id', 'job_roles', 'SET NULL'],
  ['employee_contracts', 'department_id', 'departments', 'SET NULL'],
  ['employee_contracts', 'job_position_id', 'job_positions', 'SET NULL'],
  ['employee_contracts', 'job_role_id', 'job_roles', 'SET NULL'],
];

async function setRule(knex: Knex, rule: (reference: (typeof REFS)[number]) => string) {
  for (const reference of REFS) {
    const [table, column, target] = reference;
    await knex.raw(`alter table ?? drop constraint ??, add constraint ?? foreign key (??) references ?? (id) on delete ${rule(reference)}`,
      [table, `${table}_${column}_foreign`, `${table}_${column}_foreign`, column, target]);
  }
}

/**
 * Settings → Organization: companies get address + headquarters, departments get a manager.
 * Names are unique regardless of capitals, and anything still in use can't be deleted (RESTRICT).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('companies', (table) => {
    table.boolean('is_hq').notNullable().defaultTo(false);
    table.string('address', 255);
    table.string('country', 100);
    table.string('state', 100);
    table.string('city', 100);
    table.string('zip', 20);
  });
  await knex.schema.alterTable('departments', (table) => {
    table.integer('manager_id').references('id').inTable('employees').onDelete('SET NULL');
  });

  await knex.raw(`
    alter table companies drop constraint companies_name_unique;
    alter table departments drop constraint departments_name_unique;
    alter table job_positions drop constraint job_positions_name_department_id_unique;
    alter table job_roles drop constraint job_roles_name_job_position_id_unique;
    create unique index companies_name_lower_unique on companies (lower(name));
    create unique index companies_one_hq on companies (is_hq) where is_hq;
    create unique index departments_name_lower_unique on departments (lower(name));
    create unique index job_positions_name_lower_unique on job_positions (department_id, lower(name));
    create unique index job_roles_name_lower_unique on job_roles (job_position_id, lower(name));
    alter table companies add constraint companies_name_not_blank check (length(trim(name)) > 0);
    alter table departments add constraint departments_name_not_blank check (length(trim(name)) > 0);
    alter table job_positions add constraint job_positions_name_not_blank check (length(trim(name)) > 0);
    alter table job_roles add constraint job_roles_name_not_blank check (length(trim(name)) > 0);
    alter table job_positions alter column department_id set not null;
    alter table job_roles alter column job_position_id set not null;
  `);
  // The only company becomes the headquarters.
  await knex.raw('update companies set is_hq = true where id = (select min(id) from companies) and (select count(*) from companies) = 1');
  await setRule(knex, () => 'RESTRICT');
}

export async function down(knex: Knex): Promise<void> {
  await setRule(knex, ([, , , before]) => before);
  await knex.raw(`
    alter table job_roles alter column job_position_id drop not null;
    alter table job_positions alter column department_id drop not null;
    alter table companies drop constraint companies_name_not_blank;
    alter table departments drop constraint departments_name_not_blank;
    alter table job_positions drop constraint job_positions_name_not_blank;
    alter table job_roles drop constraint job_roles_name_not_blank;
    drop index companies_name_lower_unique; drop index companies_one_hq; drop index departments_name_lower_unique;
    drop index job_positions_name_lower_unique; drop index job_roles_name_lower_unique;
    alter table companies add constraint companies_name_unique unique (name);
    alter table departments add constraint departments_name_unique unique (name);
    alter table job_positions add constraint job_positions_name_department_id_unique unique (name, department_id);
    alter table job_roles add constraint job_roles_name_job_position_id_unique unique (name, job_position_id);
  `);
  await knex.schema.alterTable('departments', (table) => table.dropColumn('manager_id'));
  await knex.schema.alterTable('companies', (table) => table.dropColumns('is_hq', 'address', 'country', 'state', 'city', 'zip'));
}
