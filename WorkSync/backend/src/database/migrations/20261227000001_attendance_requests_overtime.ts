import type { Knex } from 'knex';

/**
 * Attendance Requests also carry Overtime (Horilla keeps overtime inside the request section).
 *
 *  - attendance_requests.kind: 'attendance' (fix or add a check-in / check-out) or 'overtime' (ask for extra hours of a day to count).
 *    An overtime request has no check-in / check-out, only `overtime_minutes`.
 *  - attendances.approved_overtime_minutes: what an approver accepted for the day; later modules (payroll) read this number.
 *    attendances.ot_status follows the overtime request: none → pending → approved / rejected.
 *  - Only one open request per employee, day and kind.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('attendance_requests', (table) => {
    table.string('kind', 10).notNullable().defaultTo('attendance');
    table.integer('overtime_minutes').notNullable().defaultTo(0);
  });
  await knex.raw(`
    alter table attendance_requests alter column requested_in drop not null;
    alter table attendance_requests alter column requested_out drop not null;
    alter table attendance_requests drop constraint attendance_requests_out_after_in;
    drop index attendance_requests_one_open_per_day;
    alter table attendance_requests add constraint attendance_requests_kind_valid check (kind in ('attendance', 'overtime'));
    alter table attendance_requests add constraint attendance_requests_shape_valid check (
      (kind = 'attendance' and requested_in is not null and requested_out is not null and requested_out > requested_in and overtime_minutes = 0)
      or (kind = 'overtime' and requested_in is null and requested_out is null and overtime_minutes > 0));
    create unique index attendance_requests_one_open_per_day_kind on attendance_requests (employee_id, attendance_date, kind) where status = 'requested';
    create index attendance_requests_kind on attendance_requests (kind);
    alter table attendances add column approved_overtime_minutes integer not null default 0;
    alter table attendances add constraint attendances_approved_overtime_valid check (approved_overtime_minutes >= 0);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    alter table attendances drop column approved_overtime_minutes;
    drop index attendance_requests_one_open_per_day_kind;
    delete from attendance_requests where kind = 'overtime';
    alter table attendance_requests drop constraint attendance_requests_shape_valid;
    alter table attendance_requests drop constraint attendance_requests_kind_valid;
    alter table attendance_requests add constraint attendance_requests_out_after_in check (requested_out > requested_in);
    alter table attendance_requests alter column requested_in set not null;
    alter table attendance_requests alter column requested_out set not null;
    create unique index attendance_requests_one_open_per_day on attendance_requests (employee_id, attendance_date) where status = 'requested';
  `);
  await knex.schema.alterTable('attendance_requests', (table) => { table.dropColumn('kind'); table.dropColumn('overtime_minutes'); });
}
