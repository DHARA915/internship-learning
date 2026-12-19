import type { Knex } from 'knex';

/**
 * Yearly CTC: a yes/no flag on the contract says whether the company's PF and gratuity are counted in the CTC, and the two rates live in the payroll settings.
 * Existing contracts start with the flag off (their CTC does not change). Two deduction components get their standard names; a name that is already taken is left alone.
 */
const RENAMES: [string, string][] = [['Payroll Tax', 'Professional Tax'], ['Pension Contribution', 'Employee PF']];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => { table.boolean('employer_contributions').notNullable().defaultTo(false); });
  await knex.schema.alterTable('payroll_settings', (table) => {
    table.decimal('employer_pf_percent', 5, 2).notNullable().defaultTo(12);
    table.decimal('gratuity_percent', 5, 2).notNullable().defaultTo(4.81);
  });
  await knex.raw('alter table payroll_settings add constraint payroll_settings_employer_pf_percent_range check (employer_pf_percent between 0 and 100)');
  await knex.raw('alter table payroll_settings add constraint payroll_settings_gratuity_percent_range check (gratuity_percent between 0 and 100)');
  for (const [from, to] of RENAMES) {
    const taken = await knex('salary_components').whereRaw('lower(name) = lower(?)', [to]).where({ kind: 'deduction' }).first('id');
    if (!taken) await knex('salary_components').where({ name: from, kind: 'deduction' }).update({ name: to });
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [from, to] of RENAMES) await knex('salary_components').where({ name: to, kind: 'deduction' }).update({ name: from });
  await knex.raw('alter table payroll_settings drop constraint payroll_settings_gratuity_percent_range');
  await knex.raw('alter table payroll_settings drop constraint payroll_settings_employer_pf_percent_range');
  await knex.schema.alterTable('payroll_settings', (table) => { table.dropColumn('gratuity_percent'); table.dropColumn('employer_pf_percent'); });
  await knex.schema.alterTable('employee_contracts', (table) => { table.dropColumn('employer_contributions'); });
}
