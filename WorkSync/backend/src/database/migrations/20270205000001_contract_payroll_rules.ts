import type { Knex } from 'knex';

/**
 * Contracts feed payslips, so the terms must be complete and sane:
 * - Filing status and "loss of pay is pre-tax" are income-tax settings; tax is not calculated, so both go.
 * - The contract is the only place for a contract end date: the copy on the employee's work information goes (the Employee screens read it from the contract).
 * - The checks below protect the amounts and dates even if something writes around the API. They are `NOT VALID`, so rows saved earlier are not re-checked
 *   (an old database still migrates) while every new or changed row must obey them.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => {
    table.dropColumn('filing_status');
    table.dropColumn('loss_of_pay_is_pretax');
  });
  await knex.schema.alterTable('employee_work_info', (table) => { table.dropColumn('contract_end_date'); });

  const rule = (name: string, expression: string) =>
    knex.raw(`alter table employee_contracts add constraint employee_contracts_${name} check (${expression}) not valid`);
  await rule('status_valid', "contract_status in ('draft', 'active', 'expired', 'terminated')");
  await rule('wage_type_valid', "wage_type in ('daily', 'monthly', 'hourly')");
  await rule('pay_frequency_valid', "pay_frequency in ('weekly', 'monthly', 'semi_monthly')");
  await rule('leave_base_valid', "daily_leave_amount_base in ('basic_pay', 'monthly_ctc', 'gross_pay')");
  await rule('leave_divisor_valid', "daily_leave_amount_divisor in ('working_days', 'calendar_days')");
  await rule('wage_positive', 'wage > 0');
  await rule('dates_valid', 'contract_end_date is null or contract_end_date >= contract_start_date');
  await rule('ended_has_end_date', "contract_status not in ('expired', 'terminated') or contract_end_date is not null");
  await rule('amounts_valid', '(hourly_wage is null or hourly_wage > 0) and (monthly_ctc is null or monthly_ctc >= wage) and deduction_for_one_leave_amount >= 0');
}

export async function down(knex: Knex): Promise<void> {
  for (const name of ['status_valid', 'wage_type_valid', 'pay_frequency_valid', 'leave_base_valid', 'leave_divisor_valid', 'wage_positive', 'dates_valid', 'ended_has_end_date', 'amounts_valid']) {
    await knex.raw(`alter table employee_contracts drop constraint if exists employee_contracts_${name}`);
  }
  await knex.schema.alterTable('employee_work_info', (table) => { table.date('contract_end_date'); });
  await knex.schema.alterTable('employee_contracts', (table) => {
    table.string('filing_status', 100);
    table.boolean('loss_of_pay_is_pretax').notNullable().defaultTo(true);
  });
}
