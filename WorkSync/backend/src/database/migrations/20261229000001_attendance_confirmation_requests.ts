import type { Knex } from 'knex';

/**
 * A third kind of Attendance Request: "confirmation". An employee whose day is Pending (late, left early, short, closed by the system,
 * changed by hand ...) asks the manager or HR to confirm the day as it is, with a reason. It carries no times and no overtime.
 * Also: only one waiting time-correction OR confirmation request per employee and day, so a day never has two competing requests.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    alter table attendance_requests alter column kind type varchar(16);
    alter table attendance_requests drop constraint attendance_requests_kind_valid;
    alter table attendance_requests add constraint attendance_requests_kind_valid check (kind in ('attendance', 'overtime', 'confirmation'));
    alter table attendance_requests drop constraint attendance_requests_shape_valid;
    alter table attendance_requests add constraint attendance_requests_shape_valid check (
      (kind = 'attendance' and requested_in is not null and requested_out is not null and requested_out > requested_in and overtime_minutes = 0)
      or (kind = 'overtime' and requested_in is null and requested_out is null and overtime_minutes > 0)
      or (kind = 'confirmation' and requested_in is null and requested_out is null and overtime_minutes = 0 and activity_id is null));
    create unique index attendance_requests_one_open_day_request on attendance_requests (employee_id, attendance_date)
      where status = 'requested' and kind in ('attendance', 'confirmation');
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    drop index attendance_requests_one_open_day_request;
    delete from attendance_requests where kind = 'confirmation';
    alter table attendance_requests drop constraint attendance_requests_shape_valid;
    alter table attendance_requests add constraint attendance_requests_shape_valid check (
      (kind = 'attendance' and requested_in is not null and requested_out is not null and requested_out > requested_in and overtime_minutes = 0)
      or (kind = 'overtime' and requested_in is null and requested_out is null and overtime_minutes > 0));
    alter table attendance_requests drop constraint attendance_requests_kind_valid;
    alter table attendance_requests add constraint attendance_requests_kind_valid check (kind in ('attendance', 'overtime'));
    alter table attendance_requests alter column kind type varchar(10);
  `);
}
