import type { Knex } from 'knex';

/**
 * Contracts are Monthly or Hourly only, and always paid once a month (no pay frequency to choose). An hourly contract's pay is its hourly wage (stored in `wage` too),
 * and it carries none of the monthly loss-of-pay settings. Payslips remember which kind they are and the hours behind an hourly one (worked, paid leave, expected, lost,
 * short), so the page and the PDF can show hours instead of days.
 * It stops, changing nothing, if a contract still has a Daily wage type or a Weekly / Semi-Monthly frequency: those must be changed by hand first.
 */
export async function up(knex: Knex): Promise<void> {
  const unsupported = await knex('employee_contracts').whereNotIn('wage_type', ['monthly', 'hourly']).orWhere('pay_frequency', '<>', 'monthly').select('id', 'contract_name', 'wage_type', 'pay_frequency');
  if (unsupported.length) {
    const list = unsupported.map((row) => `#${row.id} "${row.contract_name}" (${row.wage_type}, ${row.pay_frequency})`).join('; ');
    throw new Error(`Contracts must be Monthly or Hourly and paid monthly. Change these first (edit them in Payroll → Contracts): ${list}`);
  }

  await knex('employee_contracts').where({ wage_type: 'hourly' }).update({
    hourly_wage: knex.raw('coalesce(hourly_wage, wage)'), monthly_ctc: null, deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 0,
  });
  await knex('employee_contracts').where({ wage_type: 'hourly' }).update({ wage: knex.raw('hourly_wage') });

  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_wage_type_valid');
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_pay_frequency_valid');
  await knex.raw("alter table employee_contracts add constraint employee_contracts_wage_type_valid check (wage_type in ('monthly', 'hourly'))");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_pay_frequency_valid check (pay_frequency = 'monthly')");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_hourly_has_rate check (wage_type <> 'hourly' or (hourly_wage is not null and hourly_wage > 0 and wage = hourly_wage))");

  await knex.schema.alterTable('payslips', (table) => {
    table.string('wage_type', 10).notNullable().defaultTo('monthly');
    table.integer('worked_minutes').notNullable().defaultTo(0);
    table.integer('paid_leave_minutes').notNullable().defaultTo(0);
    table.integer('expected_minutes').notNullable().defaultTo(0);
    table.integer('lost_minutes').notNullable().defaultTo(0);
    table.integer('short_minutes').notNullable().defaultTo(0);
  });
  await knex.raw("alter table payslips add constraint payslips_wage_type_valid check (wage_type in ('monthly', 'hourly'))");
  await knex.raw('alter table payslips add constraint payslips_minutes_valid check (worked_minutes >= 0 and paid_leave_minutes >= 0 and expected_minutes >= 0 and lost_minutes >= 0 and short_minutes >= 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table payslips drop constraint if exists payslips_minutes_valid');
  await knex.raw('alter table payslips drop constraint if exists payslips_wage_type_valid');
  await knex.schema.alterTable('payslips', (table) => {
    for (const column of ['wage_type', 'worked_minutes', 'paid_leave_minutes', 'expected_minutes', 'lost_minutes', 'short_minutes']) table.dropColumn(column);
  });
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_hourly_has_rate');
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_pay_frequency_valid');
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_wage_type_valid');
  await knex.raw("alter table employee_contracts add constraint employee_contracts_wage_type_valid check (wage_type in ('daily', 'monthly', 'hourly'))");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_pay_frequency_valid check (pay_frequency in ('weekly', 'monthly', 'semi_monthly'))");
}
