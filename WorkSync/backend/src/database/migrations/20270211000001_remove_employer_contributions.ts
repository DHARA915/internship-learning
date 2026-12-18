import type { Knex } from 'knex';

/**
 * Employer contributions are no longer part of the CTC split: the Special Allowance is now CTC − basic − allowances. The employer-contribution components
 * (and the structure rows that used them), the employer lines of payslips and the payslips' employer total are removed. Payslips already made keep their
 * paid amounts; a Draft is made again from Generate to get the new split.
 */
export async function up(knex: Knex): Promise<void> {
  await knex('payslip_lines').where({ kind: 'employer' }).delete();
  await knex.raw("alter table payslip_lines drop constraint payslip_lines_kind_valid");
  await knex.raw("alter table payslip_lines add constraint payslip_lines_kind_valid check (kind in ('earning', 'deduction'))");
  await knex.schema.alterTable('payslips', (table) => { table.dropColumn('employer_contributions'); });

  const components = knex('salary_components').where({ kind: 'employer_contribution' }).select('id');
  await knex('salary_structure_components').whereIn('component_id', components).delete();
  await knex('salary_components').where({ kind: 'employer_contribution' }).delete();
  await knex.raw('alter table salary_components drop constraint salary_components_kind_check');
  await knex.raw("alter table salary_components add constraint salary_components_kind_check check (kind in ('allowance', 'deduction'))");
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table salary_components drop constraint salary_components_kind_check');
  await knex.raw("alter table salary_components add constraint salary_components_kind_check check (kind in ('allowance', 'deduction', 'employer_contribution'))");
  await knex.raw("alter table payslip_lines drop constraint payslip_lines_kind_valid");
  await knex.raw("alter table payslip_lines add constraint payslip_lines_kind_valid check (kind in ('earning', 'deduction', 'employer'))");
  await knex.schema.alterTable('payslips', (table) => { table.decimal('employer_contributions', 12, 2).notNullable().defaultTo(0); });
}
