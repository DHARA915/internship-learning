import type { Knex } from 'knex';

/**
 * A contract covers whole calendar months: it starts on the 1st and, if it has an end date, ends on a month's last day (no end date = it renews every month).
 * That keeps every month under exactly one contract, so a payslip never has to split a month. Existing dates are moved out to the nearest month boundary
 * (the start back to the 1st, the end forward to the last day); if that would make two contracts of one employee overlap, nothing is changed and the migration lists them.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw("update employee_contracts set contract_start_date = date_trunc('month', contract_start_date)::date where contract_start_date <> date_trunc('month', contract_start_date)::date");
  await knex.raw("update employee_contracts set contract_end_date = (date_trunc('month', contract_end_date) + interval '1 month - 1 day')::date where contract_end_date is not null and contract_end_date <> (date_trunc('month', contract_end_date) + interval '1 month - 1 day')::date");

  const clashes = await knex.raw(`
    select a.employee_id, a.id as first_id, a.contract_name as first_name, b.id as second_id, b.contract_name as second_name
    from employee_contracts a join employee_contracts b on a.employee_id = b.employee_id and a.id < b.id
    where a.contract_status in ('active', 'expired', 'terminated') and b.contract_status in ('active', 'expired', 'terminated')
      and a.contract_start_date <= coalesce(b.contract_end_date, 'infinity'::date) and b.contract_start_date <= coalesce(a.contract_end_date, 'infinity'::date)`);
  if (clashes.rows.length) {
    const list = clashes.rows.map((row: { first_id: number; first_name: string; second_id: number; second_name: string }) => `#${row.first_id} "${row.first_name}" and #${row.second_id} "${row.second_name}"`).join('; ');
    throw new Error(`Contracts must cover whole months. Moving these dates to month boundaries would make contracts overlap: ${list}. End the earlier one on the last day of a month, or start the later one on the 1st of the next month, then run the migration again.`);
  }

  await knex.raw("alter table employee_contracts add constraint employee_contracts_starts_on_first check (extract(day from contract_start_date) = 1)");
  await knex.raw("alter table employee_contracts add constraint employee_contracts_ends_on_last check (contract_end_date is null or contract_end_date = (date_trunc('month', contract_end_date) + interval '1 month - 1 day')::date)");
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_ends_on_last');
  await knex.raw('alter table employee_contracts drop constraint if exists employee_contracts_starts_on_first');
}
