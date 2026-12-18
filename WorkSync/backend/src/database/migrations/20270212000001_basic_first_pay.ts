import type { Knex } from 'knex';

/**
 * Pay is counted from the basic up: a Monthly contract stores the yearly basic salary, the salary structure's allowances (fixed or % of basic) are added to it and its
 * deductions taken off. Nothing is balanced against a CTC any more: the CTC is shown as the yearly gross (gross × 12) and is never an input.
 *  - Contracts: `annual_ctc` becomes `annual_basic` (old value × the structure's basic %, 50% when it has none); `wage` stays the monthly figure (annual basic ÷ 12).
 *    A loss-of-pay base of "monthly CTC" becomes "gross pay".
 *  - Components: "% of CTC" becomes "% of basic" with the value restated on the basic (e.g. 5% of a CTC whose basic is 50% = 10% of basic, at most 100).
 *  - Structures lose their basic %; payslips lose their monthly CTC column. Payslip lines already made keep their lines, including any Special Allowance line.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`update salary_components sc set calc_type = 'percent_of_basic',
    value = least(100, round(sc.value * 100 / coalesce((select max(s.basic_percent) from salary_structures s join salary_structure_components l on l.structure_id = s.id where l.component_id = sc.id), 50), 2))
    where sc.calc_type = 'percent_of_ctc'`);
  await knex.raw('alter table salary_components drop constraint salary_components_calc_type_check');
  await knex.raw("alter table salary_components add constraint salary_components_calc_type_check check (calc_type in ('fixed', 'percent_of_basic'))");

  await knex.raw('alter table employee_contracts drop constraint employee_contracts_annual_ctc_valid');
  await knex.raw('alter table employee_contracts rename column annual_ctc to annual_basic');
  await knex.raw(`update employee_contracts c set annual_basic = round(c.annual_basic * coalesce(s.basic_percent, 50) / 100, 2)
    from salary_structures s where s.id = c.salary_structure_id and c.wage_type = 'monthly'`);
  await knex.raw("update employee_contracts set annual_basic = round(annual_basic * 0.5, 2) where wage_type = 'monthly' and salary_structure_id is null");
  await knex.raw("update employee_contracts set wage = round(annual_basic / 12, 2) where wage_type = 'monthly'");
  await knex.raw("update employee_contracts set daily_leave_amount_base = 'gross_pay' where daily_leave_amount_base = 'monthly_ctc'");
  await knex.raw('alter table employee_contracts drop constraint employee_contracts_leave_base_valid');
  await knex.raw("alter table employee_contracts add constraint employee_contracts_leave_base_valid check (daily_leave_amount_base in ('basic_pay', 'gross_pay'))");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_annual_basic_valid check ((wage_type = 'monthly' and annual_basic > 0 and salary_structure_id is not null) or (wage_type = 'hourly' and annual_basic is null))");

  await knex.raw('alter table salary_structures drop constraint salary_structures_basic_percent_valid');
  await knex.schema.alterTable('salary_structures', (table) => { table.dropColumn('basic_percent'); });
  await knex.schema.alterTable('payslips', (table) => { table.dropColumn('monthly_ctc'); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('payslips', (table) => { table.decimal('monthly_ctc', 12, 2); });
  await knex.schema.alterTable('salary_structures', (table) => { table.decimal('basic_percent', 5, 2); });
  await knex('salary_structures').where({ pay_type: 'monthly' }).update({ basic_percent: 50 });
  await knex.raw("alter table salary_structures add constraint salary_structures_basic_percent_valid check ((pay_type = 'monthly' and basic_percent > 0 and basic_percent <= 100) or (pay_type = 'hourly' and basic_percent is null))");
  await knex.raw('alter table employee_contracts drop constraint employee_contracts_annual_basic_valid');
  await knex.raw('alter table employee_contracts drop constraint employee_contracts_leave_base_valid');
  await knex.raw("alter table employee_contracts add constraint employee_contracts_leave_base_valid check (daily_leave_amount_base in ('basic_pay', 'monthly_ctc', 'gross_pay'))");
  await knex.raw("update employee_contracts set annual_basic = round(annual_basic * 2, 2) where wage_type = 'monthly'");
  await knex.raw('alter table employee_contracts rename column annual_basic to annual_ctc');
  await knex.raw("update employee_contracts set wage = round(annual_ctc / 12, 2) where wage_type = 'monthly'");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_annual_ctc_valid check ((wage_type = 'monthly' and annual_ctc > 0 and salary_structure_id is not null) or (wage_type = 'hourly' and annual_ctc is null))");
  await knex.raw('alter table salary_components drop constraint salary_components_calc_type_check');
  await knex.raw("alter table salary_components add constraint salary_components_calc_type_check check (calc_type in ('fixed', 'percent_of_basic', 'percent_of_ctc'))");
}
