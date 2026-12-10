import type { Knex } from 'knex';

/**
 * Leave requests (My Leave Requests, then Leave Requests): an employee's request for days off.
 *
 *  - `days` is the number of leave days counted when the request was saved (weekly offs and holidays skipped when the leave type says so, half days as 0.5).
 *  - Status: requested (waiting for a decision) → approved or rejected; cancelled when the employee (or HR) withdraws it. Only an approved request has taken days
 *    from the balance (`leave_balances.used_days`, with a `leave_ledger` row); the days of a requested one are held back by the pages, not stored.
 *  - One attachment per request (the leave type may require it).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('leave_requests', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.integer('leave_type_id').notNullable().references('id').inTable('leave_types').onDelete('RESTRICT');
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    // full = the whole day, first_half = the morning only, second_half = the afternoon only. A one-day request uses the start breakdown.
    table.string('start_breakdown', 12).notNullable().defaultTo('full');
    table.string('end_breakdown', 12).notNullable().defaultTo('full');
    table.decimal('days', 5, 1).notNullable();
    table.string('description', 1000).notNullable();
    table.string('attachment_url', 500);
    table.string('attachment_name', 255);
    table.string('status', 10).notNullable().defaultTo('requested');
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at', { useTz: true });
    table.string('decision_reason', 500);
    table.timestamps(true, true);
    table.index(['employee_id', 'start_date']);
    table.index(['status', 'start_date']);
    table.index('leave_type_id');
  });
  await knex.raw('alter table leave_requests add constraint leave_requests_dates_check check (end_date >= start_date and days > 0)');
  await knex.raw(`alter table leave_requests add constraint leave_requests_status_check check (status in ('requested', 'approved', 'rejected', 'cancelled'))`);
  await knex.raw(`alter table leave_requests add constraint leave_requests_breakdown_check check (start_breakdown in ('full', 'first_half', 'second_half') and end_breakdown in ('full', 'first_half', 'second_half'))`);
  // The history of a balance can point at the request that used or refunded its days.
  await knex.schema.alterTable('leave_ledger', (table) => {
    table.integer('request_id').references('id').inTable('leave_requests').onDelete('SET NULL');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_ledger', (table) => table.dropColumn('request_id'));
  await knex.schema.dropTableIfExists('leave_requests');
}
