import type { Knex } from 'knex';

/**
 * Employee → Requests → Shift Requests / Shift Allocations. One request moves an employee to another shift
 * from `requested_date` until `requested_till` (or for good when permanent). A swap (`reallocate_to`) also moves
 * the partner, who must first say they are available. Approved requests are applied to the employee's work info
 * on their date and reverted after `requested_till` (see shift.request.job).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('shift_requests', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    table.integer('shift_id').notNullable().references('id').inTable('shifts').onDelete('RESTRICT').index();
    // The employee's shift when the request was made (what they go back to).
    table.integer('previous_shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.date('requested_date').notNullable().index();
    table.date('requested_till');
    table.boolean('is_permanent').notNullable().defaultTo(false);
    // Swap: the colleague who takes over the employee's previous shift, and the shift they had.
    table.integer('reallocate_to').references('id').inTable('employees').onDelete('SET NULL').index();
    table.integer('partner_previous_shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.string('partner_response', 15);
    table.string('description', 255).notNullable();
    table.string('status', 10).notNullable().defaultTo('requested').index();
    // Applied to work info on the requested date; reverted (temporary requests) after the till date.
    table.boolean('applied').notNullable().defaultTo(false);
    table.boolean('reverted').notNullable().defaultTo(false);
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`
    alter table shift_requests add constraint shift_requests_status_valid check (status in ('requested', 'approved', 'canceled'));
    alter table shift_requests add constraint shift_requests_till_after_date check (requested_till is null or requested_till >= requested_date);
    alter table shift_requests add constraint shift_requests_permanent_no_till check ((is_permanent and requested_till is null) or (not is_permanent and requested_till is not null));
    alter table shift_requests add constraint shift_requests_partner_not_self check (reallocate_to is null or reallocate_to <> employee_id);
    alter table shift_requests add constraint shift_requests_partner_response_valid check (
      (reallocate_to is null and partner_response is null) or partner_response in ('pending', 'available', 'not_available'));
    alter table shift_requests add constraint shift_requests_description_not_blank check (length(trim(description)) > 0);
  `);

  await knex.schema.createTable('shift_request_comments', (table) => {
    table.increments('id').primary();
    table.integer('request_id').notNullable().references('id').inTable('shift_requests').onDelete('CASCADE').index();
    table.integer('user_id').references('id').inTable('users').onDelete('SET NULL');
    table.string('comment', 1000).notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw('alter table shift_request_comments add constraint shift_request_comments_not_blank check (length(trim(comment)) > 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('shift_request_comments');
  await knex.schema.dropTableIfExists('shift_requests');
}
