import type { Knex } from 'knex';

/**
 * Attendance (Check-in / Check-out, My Attendances, Attendances, Requests, Dashboard, Calendar).
 *
 *  - attendances: one row per employee per day. The summary every list, calendar and dashboard reads (first in, last out,
 *    worked, break, late / early out / short, overtime). The shift's times and minimum are copied onto the row so editing
 *    the shift later never rewrites a past day. A day with no punches has no row; absent days are worked out from the shift
 *    schedule.
 *  - attendance_activities: one row per check-in / check-out pair (Horilla's "Attendance Activities"). A day can have many.
 *    check_out_at is empty while the session runs. The database allows only ONE open session per employee, so two tabs or a
 *    double click can never start two. Break time is the gap between one pair's check-out and the next pair's check-in.
 *  - attendance_requests: an employee's correction request for their own day: fix one session (activity_id) or add a missed
 *    one (activity_id empty). The decision and reason live on the same row.
 *
 * Every instant is stored in UTC; the attendance date is the day in the company's time zone (COMPANY_TIMEZONE).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('attendances', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.date('attendance_date').notNullable();
    table.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.timestamp('shift_start', { useTz: true });
    table.timestamp('shift_end', { useTz: true });
    table.integer('minimum_minutes').notNullable().defaultTo(0);
    table.integer('grace_minutes').notNullable().defaultTo(0);
    table.timestamp('first_in', { useTz: true });
    table.timestamp('last_out', { useTz: true });
    table.integer('worked_minutes').notNullable().defaultTo(0);
    table.integer('break_minutes').notNullable().defaultTo(0);
    table.integer('late_minutes').notNullable().defaultTo(0);
    table.integer('early_out_minutes').notNullable().defaultTo(0);
    table.integer('short_minutes').notNullable().defaultTo(0);
    table.integer('overtime_minutes').notNullable().defaultTo(0);
    table.string('ot_status', 10).notNullable().defaultTo('none');
    table.string('clock_status', 12).notNullable().defaultTo('working');
    table.boolean('is_validated').notNullable().defaultTo(false);
    table.integer('validated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('validated_at', { useTz: true });
    table.string('source', 10).notNullable().defaultTo('clock');
    table.text('notes');
    table.timestamps(true, true);
    table.unique(['employee_id', 'attendance_date'], { indexName: 'attendances_employee_day_unique' });
    table.index('attendance_date');
    table.index('clock_status');
    table.index('is_validated');
  });
  await knex.raw(`
    alter table attendances add constraint attendances_clock_status_valid check (clock_status in ('working', 'closed', 'auto_closed'));
    alter table attendances add constraint attendances_ot_status_valid check (ot_status in ('none', 'pending', 'approved', 'rejected'));
    alter table attendances add constraint attendances_source_valid check (source in ('clock', 'manual', 'request'));
    alter table attendances add constraint attendances_minutes_valid check (
      minimum_minutes >= 0 and grace_minutes >= 0 and worked_minutes >= 0 and break_minutes >= 0
      and late_minutes >= 0 and early_out_minutes >= 0 and short_minutes >= 0 and overtime_minutes >= 0);
    alter table attendances add constraint attendances_in_before_out check (last_out is null or first_in is null or last_out >= first_in);
  `);

  await knex.schema.createTable('attendance_activities', (table) => {
    table.increments('id').primary();
    table.integer('attendance_id').notNullable().references('id').inTable('attendances').onDelete('CASCADE').index();
    // Kept on the row so "one open session per employee" can be a plain unique index.
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.timestamp('check_in_at', { useTz: true }).notNullable();
    table.timestamp('check_out_at', { useTz: true });
    table.string('source', 10).notNullable().defaultTo('clock');
    table.timestamps(true, true);
  });
  await knex.raw(`
    alter table attendance_activities add constraint attendance_activities_source_valid check (source in ('clock', 'auto', 'request', 'manual'));
    alter table attendance_activities add constraint attendance_activities_out_after_in check (check_out_at is null or check_out_at >= check_in_at);
    create unique index attendance_activities_one_open_session on attendance_activities (employee_id) where check_out_at is null;
  `);

  await knex.schema.createTable('attendance_requests', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    table.date('attendance_date').notNullable();
    // The session to correct; empty = "add a missed session".
    table.integer('activity_id').references('id').inTable('attendance_activities').onDelete('SET NULL');
    table.timestamp('requested_in', { useTz: true }).notNullable();
    table.timestamp('requested_out', { useTz: true }).notNullable();
    table.text('description').notNullable();
    table.string('status', 10).notNullable().defaultTo('requested');
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at', { useTz: true });
    table.text('decision_reason');
    table.timestamps(true, true);
    table.index('attendance_date');
    table.index('status');
  });
  await knex.raw(`
    alter table attendance_requests add constraint attendance_requests_status_valid check (status in ('requested', 'approved', 'rejected', 'cancelled'));
    alter table attendance_requests add constraint attendance_requests_out_after_in check (requested_out > requested_in);
    create unique index attendance_requests_one_open_per_day on attendance_requests (employee_id, attendance_date) where status = 'requested';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('attendance_requests');
  await knex.schema.dropTableIfExists('attendance_activities');
  await knex.schema.dropTableIfExists('attendances');
}
