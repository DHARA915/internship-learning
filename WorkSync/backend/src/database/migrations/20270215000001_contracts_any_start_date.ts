import type { Knex } from 'knex';

/**
 * A contract may start and end on any day, from the employee's joining date on (an employee who joins on the 9th has a contract from the 9th). The payslip of a
 * month the contract only partly covers is worked out per day inside the calculator, so the "starts on the 1st / ends on a month's last day" checks go.
 * `down` puts them back as NOT VALID: new rows are checked again, contracts saved in between are left alone.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_ends_on_last');
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_starts_on_first');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table employee_contracts add constraint employee_contracts_starts_on_first check (extract(day from contract_start_date) = 1) not valid');
  await knex.raw("alter table employee_contracts add constraint employee_contracts_ends_on_last check (contract_end_date is null or contract_end_date = (date_trunc('month', contract_end_date) + interval '1 month - 1 day')::date) not valid");
}
