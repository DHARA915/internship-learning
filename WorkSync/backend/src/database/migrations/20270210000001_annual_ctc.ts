import type { Knex } from 'knex';

/**
 * Annual CTC based pay. A Monthly contract now stores the yearly CTC; the monthly CTC (÷ 12), the basic (the structure's share of it), the allowances,
 * the employer contributions and a balancing "Special Allowance" are all worked out from it by the salary structure, so the payslip never has to guess.
 *  - Components: a new kind (employer_contribution: part of CTC, not paid out) and a new calculation (percent_of_ctc).
 *  - Structures: a pay type (monthly / hourly) and, for monthly ones, the basic's percent of the monthly CTC.
 *  - Contracts: annual_ctc replaces monthly_ctc (existing Monthly contracts: (monthly CTC, else basic) × 12); `wage` of a Monthly contract is the monthly CTC.
 *    A Monthly contract must have a structure (one is created when none exists) and an Hourly one none of the monthly pay terms.
 *  - Payslips: the monthly CTC and the employer contributions are kept, and lines may be employer contributions or the balancing allowance.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table salary_components alter column kind type varchar(30)');
  await knex.raw('alter table salary_components drop constraint salary_components_kind_check');
  await knex.raw("alter table salary_components add constraint salary_components_kind_check check (kind in ('allowance', 'deduction', 'employer_contribution'))");
  await knex.raw('alter table salary_components drop constraint salary_components_calc_type_check');
  await knex.raw("alter table salary_components add constraint salary_components_calc_type_check check (calc_type in ('fixed', 'percent_of_basic', 'percent_of_ctc'))");
  // "Special Allowance" now names the balancing line of every payslip, so a component may not use it.
  await knex.raw(`update salary_components set name = 'Fixed Special Allowance' where kind = 'allowance' and lower(name) = 'special allowance'
    and not exists (select 1 from salary_components other where other.kind = 'allowance' and lower(other.name) = 'fixed special allowance')`);

  await knex.schema.alterTable('salary_structures', (table) => {
    table.string('pay_type', 10).notNullable().defaultTo('monthly');
    table.decimal('basic_percent', 5, 2);
  });
  await knex('salary_structures').update({ basic_percent: 50 });
  await knex.raw("alter table salary_structures add constraint salary_structures_pay_type_valid check (pay_type in ('monthly', 'hourly'))");
  await knex.raw("alter table salary_structures add constraint salary_structures_basic_percent_valid check ((pay_type = 'monthly' and basic_percent > 0 and basic_percent <= 100) or (pay_type = 'hourly' and basic_percent is null))");

  await knex.schema.alterTable('employee_contracts', (table) => { table.decimal('annual_ctc', 14, 2); });
  await knex.raw("update employee_contracts set annual_ctc = round(coalesce(monthly_ctc, wage) * 12, 2) where wage_type = 'monthly'");
  await knex.raw("update employee_contracts set wage = round(annual_ctc / 12, 2) where wage_type = 'monthly'");
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_amounts_valid');
  await knex.schema.alterTable('employee_contracts', (table) => { table.dropColumn('monthly_ctc'); });
  await knex.raw('alter table employee_contracts add constraint employee_contracts_amounts_valid check ((hourly_wage is null or hourly_wage > 0) and deduction_for_one_leave_amount >= 0)');

  const missing = await knex('employee_contracts').where({ wage_type: 'monthly' }).whereNull('salary_structure_id').count<{ count: string }>('id as count').first();
  if (Number(missing?.count ?? 0) > 0) {
    let structure = await knex('salary_structures').where({ pay_type: 'monthly' }).orderBy('id').first('id');
    if (!structure) {
      const [created] = await knex('salary_structures').insert({ name: 'Standard Employee', description: 'Basic 50% of the monthly CTC', pay_type: 'monthly', basic_percent: 50 }).returning('id');
      structure = { id: created.id as number };
    }
    await knex('employee_contracts').where({ wage_type: 'monthly' }).whereNull('salary_structure_id').update({ salary_structure_id: structure.id });
  }
  await knex('employee_contracts').where({ wage_type: 'hourly' }).update({ salary_structure_id: null });
  await knex.raw("alter table employee_contracts add constraint employee_contracts_annual_ctc_valid check ((wage_type = 'monthly' and annual_ctc > 0 and salary_structure_id is not null) or (wage_type = 'hourly' and annual_ctc is null))");

  await knex.schema.alterTable('payslips', (table) => {
    table.decimal('monthly_ctc', 12, 2);
    table.decimal('employer_contributions', 12, 2).notNullable().defaultTo(0);
  });
  await knex.raw('alter table payslip_lines drop constraint payslip_lines_kind_valid');
  await knex.raw("alter table payslip_lines add constraint payslip_lines_kind_valid check (kind in ('earning', 'deduction', 'employer'))");
  await knex.raw('alter table payslip_lines drop constraint payslip_lines_source_valid');
  await knex.raw("alter table payslip_lines add constraint payslip_lines_source_valid check (source in ('basic', 'component', 'balancing', 'overtime', 'loss_of_pay'))");
}

export async function down(knex: Knex): Promise<void> {
  await knex('payslip_lines').whereIn('kind', ['employer']).delete();
  await knex('payslip_lines').where({ source: 'balancing' }).update({ source: 'component' });
  await knex.raw('alter table payslip_lines drop constraint payslip_lines_source_valid');
  await knex.raw("alter table payslip_lines add constraint payslip_lines_source_valid check (source in ('basic', 'component', 'overtime', 'loss_of_pay'))");
  await knex.raw('alter table payslip_lines drop constraint payslip_lines_kind_valid');
  await knex.raw("alter table payslip_lines add constraint payslip_lines_kind_valid check (kind in ('earning', 'deduction'))");
  await knex.schema.alterTable('payslips', (table) => { table.dropColumn('monthly_ctc'); table.dropColumn('employer_contributions'); });

  await knex.raw('alter table employee_contracts drop constraint employee_contracts_annual_ctc_valid');
  await knex.raw('alter table employee_contracts drop constraint employee_contracts_amounts_valid');
  await knex.schema.alterTable('employee_contracts', (table) => { table.decimal('monthly_ctc', 12, 2); });
  await knex.raw("update employee_contracts set monthly_ctc = wage where wage_type = 'monthly'");
  await knex.raw("update employee_contracts set wage = round(wage * 0.5, 2) where wage_type = 'monthly'");
  await knex.raw('alter table employee_contracts add constraint employee_contracts_amounts_valid check ((hourly_wage is null or hourly_wage > 0) and (monthly_ctc is null or monthly_ctc >= wage) and deduction_for_one_leave_amount >= 0)');
  await knex.schema.alterTable('employee_contracts', (table) => { table.dropColumn('annual_ctc'); });

  await knex.raw('alter table salary_structures drop constraint salary_structures_basic_percent_valid');
  await knex.raw('alter table salary_structures drop constraint salary_structures_pay_type_valid');
  await knex.schema.alterTable('salary_structures', (table) => { table.dropColumn('basic_percent'); table.dropColumn('pay_type'); });
  await knex('salary_components').where({ kind: 'employer_contribution' }).delete().catch(() => undefined);
  await knex('salary_components').where({ calc_type: 'percent_of_ctc' }).update({ calc_type: 'percent_of_basic' });
  await knex.raw('alter table salary_components drop constraint salary_components_calc_type_check');
  await knex.raw("alter table salary_components add constraint salary_components_calc_type_check check (calc_type in ('fixed', 'percent_of_basic'))");
  await knex.raw('alter table salary_components drop constraint salary_components_kind_check');
  await knex.raw("alter table salary_components add constraint salary_components_kind_check check (kind in ('allowance', 'deduction'))");
  await knex.raw('alter table salary_components alter column kind type varchar(20)');
}
