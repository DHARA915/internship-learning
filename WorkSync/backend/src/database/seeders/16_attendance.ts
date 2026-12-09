import type { Knex } from 'knex';
import { buildDemoDay, type DemoShiftTimes } from '../demo-attendance.js';
import { companyToday } from '../../utils/companyTime.js';
import { addDays, weekdayOf } from '../../utils/rotation.js';

/** How many days back the demo check-ins go (up to yesterday; today is left for you to use the clock). */
const DEMO_DAYS = 30;
/** Days with a problem (late, early out, short, closed by the system) that are older than this were already reviewed; newer ones wait for a manager. */
const VALIDATED_AFTER_DAYS = 7;
/** A few days where nobody checked out and the hourly job closed the day (employee position in the list, days ago). */
const FORGOT = [[3, 6], [11, 12], [19, 20]] as const;
const CHUNK = 200;

/** Marks the demo days, so a second run knows they are already there. */
const DEMO_NOTE = 'Demo data';

/**
 * Demo Attendance → Check-in / Check-out: about a month of check-ins and check-outs for every active employee, following their
 * shift (week offs skipped). Nobody is left checked in. Days that already have attendance (for example your own test check-ins)
 * are left exactly as they are and only the empty days are filled. Once the demo days exist, running it again adds nothing.
 */
export async function seed(knex: Knex): Promise<void> {
  if (!(await knex('attendances').where({ notes: DEMO_NOTE }).first('id'))) await fillDemoDays(knex);
  await addDemoOvertimeRequests(knex);
  await addDemoConfirmationRequests(knex);
}

async function fillDemoDays(knex: Knex): Promise<void> {
  const employees = await knex('employees as e').join('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).orderBy('e.id')
    .select('e.id', 'w.shift_id', knex.raw("to_char(w.date_joining, 'YYYY-MM-DD') as joined"));
  const shifts = new Map<number, { grace: number; days: Map<string, DemoShiftTimes> }>();
  for (const shift of await knex('shifts').select('id', 'grace_minutes')) shifts.set(shift.id, { grace: shift.grace_minutes ?? 0, days: new Map() });
  for (const schedule of await knex('shift_schedules').select('shift_id', 'day', knex.raw("to_char(start_time, 'HH24:MI') as start_time"),
    knex.raw("to_char(end_time, 'HH24:MI') as end_time"), 'minimum_working_minutes', 'is_night_shift')) {
    shifts.get(schedule.shift_id)?.days.set(schedule.day, schedule);
  }

  const today = companyToday();
  const taken = new Set((await knex('attendances').select('employee_id', knex.raw("to_char(attendance_date, 'YYYY-MM-DD') as attendance_date")))
    .map((row: { employee_id: number; attendance_date: string }) => `${row.employee_id}:${row.attendance_date}`));
  const forgot = new Set(FORGOT.map(([position, daysAgo]) => `${employees[position % employees.length]?.id}:${addDays(today, -daysAgo)}`));
  const rows: Record<string, unknown>[] = [];
  const sessionsOf = new Map<string, { checkIn: Date; checkOut: Date; source: string }[]>();

  for (let daysAgo = DEMO_DAYS; daysAgo >= 1; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    const weekday = weekdayOf(date);
    for (const employee of employees) {
      if (employee.joined && date < employee.joined) continue;
      if (taken.has(`${employee.id}:${date}`)) continue; // a day that already has attendance stays as it is
      const shift = employee.shift_id ? shifts.get(employee.shift_id) : undefined;
      let times: DemoShiftTimes | null = null;
      if (shift?.days.size) {
        times = shift.days.get(weekday) ?? null;
        if (!times) continue; // the shift's week off
      } else if (weekday === 'saturday' || weekday === 'sunday') continue; // no weekly schedule: Monday to Friday
      const day = buildDemoDay({ employeeId: employee.id, date, times, graceMinutes: shift?.grace ?? 0, forgot: forgot.has(`${employee.id}:${date}`) });
      if (!day) continue; // absent
      const { summary } = day;
      // Like the real rule: a clean day (on time, full hours, closed by the employee) confirmed itself when it closed; older days with a problem were reviewed.
      const clean = day.clockStatus === 'closed' && !summary.lateMinutes && !summary.earlyOutMinutes && !summary.shortMinutes;
      const validated = clean || daysAgo > VALIDATED_AFTER_DAYS;
      rows.push({
        employee_id: employee.id, attendance_date: date, shift_id: employee.shift_id,
        shift_start: day.shift?.start ?? null, shift_end: day.shift?.end ?? null, minimum_minutes: day.shift?.minimumMinutes ?? 0, grace_minutes: day.shift?.graceMinutes ?? 0,
        first_in: summary.firstIn, last_out: summary.lastOut, worked_minutes: summary.workedMinutes, break_minutes: summary.breakMinutes,
        late_minutes: summary.lateMinutes, early_out_minutes: summary.earlyOutMinutes, short_minutes: summary.shortMinutes, overtime_minutes: summary.overtimeMinutes,
        ot_status: 'none', clock_status: day.clockStatus,
        is_validated: validated, validated_at: validated ? knex.fn.now() : null, source: 'clock', notes: DEMO_NOTE,
      });
      sessionsOf.set(`${employee.id}:${date}`, day.sessions);
    }
  }

  await knex.transaction(async (trx) => {
    const activities: Record<string, unknown>[] = [];
    for (let from = 0; from < rows.length; from += CHUNK) {
      const saved = await trx('attendances').insert(rows.slice(from, from + CHUNK)).returning(['id', 'employee_id', knex.raw("to_char(attendance_date, 'YYYY-MM-DD') as attendance_date")]);
      for (const attendance of saved as { id: number; employee_id: number; attendance_date: string }[]) {
        for (const session of sessionsOf.get(`${attendance.employee_id}:${attendance.attendance_date}`) ?? []) {
          activities.push({ attendance_id: attendance.id, employee_id: attendance.employee_id, check_in_at: session.checkIn, check_out_at: session.checkOut, source: session.source });
        }
      }
    }
    for (let from = 0; from < activities.length; from += CHUNK) await trx('attendance_activities').insert(activities.slice(from, from + CHUNK));
  });
}

/**
 * Overtime is only ever "requested" or "approved" through an Attendance Request, so every demo day with overtime gets a real request:
 * older (validated) days were decided (mostly approved), recent ones wait for the employee's manager. Days that already have an
 * overtime request are skipped, so this is safe to run again.
 */
async function addDemoOvertimeRequests(knex: Knex): Promise<void> {
  const days = await knex('attendances as t').where({ 't.notes': DEMO_NOTE }).where('t.overtime_minutes', '>', 0).whereNot('t.clock_status', 'working')
    .whereNotExists(knex('attendance_requests as r').whereRaw('r.employee_id = t.employee_id and r.attendance_date = t.attendance_date').where('r.kind', 'overtime'))
    .orderBy('t.id').select('t.id', 't.employee_id', knex.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"), 't.overtime_minutes', 't.is_validated');
  if (!days.length) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  await knex.transaction(async (trx) => {
    for (const [position, day] of (days as { id: number; employee_id: number; attendance_date: string; overtime_minutes: number; is_validated: boolean }[]).entries()) {
      const status = !day.is_validated ? 'requested' : position % 4 === 3 ? 'rejected' : 'approved';
      const decided = status !== 'requested';
      await trx('attendance_requests').insert({
        employee_id: day.employee_id, attendance_date: day.attendance_date, kind: 'overtime', overtime_minutes: day.overtime_minutes,
        description: 'Worked beyond the shift', status, decided_by: decided ? (admin?.id ?? null) : null, decided_at: decided ? trx.fn.now() : null,
        decision_reason: status === 'rejected' ? 'Not planned overtime' : null,
      });
      await trx('attendances').where({ id: day.id }).update({
        ot_status: status === 'requested' ? 'pending' : status, approved_overtime_minutes: status === 'approved' ? day.overtime_minutes : 0,
      });
    }
  });
}

/**
 * A few Pending demo days (a problem, not yet reviewed) already have the employee's confirmation request waiting, so a manager opening
 * Attendance Requests sees real ones to decide. Every third such day; days that already have a request are skipped, so this is safe to run again.
 */
async function addDemoConfirmationRequests(knex: Knex): Promise<void> {
  // Once is enough: picking "every third" again after some were added would add more each run.
  if (await knex('attendance_requests').where({ kind: 'confirmation' }).first('id')) return;
  const reasonOf = (day: { late_minutes: number; early_out_minutes: number; short_minutes: number }) => (day.late_minutes > 0 ? 'I was delayed on the way to work'
    : day.early_out_minutes > 0 ? 'I left early with my manager\'s permission' : 'I worked from another place for the rest of the day');
  const days = await knex('attendances as t').where({ 't.notes': DEMO_NOTE, 't.is_validated': false, 't.clock_status': 'closed', 't.source': 'clock' })
    .where((condition) => condition.where('t.late_minutes', '>', 0).orWhere('t.early_out_minutes', '>', 0).orWhere('t.short_minutes', '>', 0))
    .whereNotExists(knex('attendance_requests as r').whereRaw('r.employee_id = t.employee_id and r.attendance_date = t.attendance_date').whereIn('r.kind', ['attendance', 'confirmation']))
    .orderBy('t.id').select('t.employee_id', knex.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"), 't.late_minutes', 't.early_out_minutes', 't.short_minutes');
  const chosen = (days as { employee_id: number; attendance_date: string; late_minutes: number; early_out_minutes: number; short_minutes: number }[]).filter((_day, index) => index % 3 === 0);
  if (!chosen.length) return;
  await knex('attendance_requests').insert(chosen.map((day) => ({
    employee_id: day.employee_id, attendance_date: day.attendance_date, kind: 'confirmation', description: reasonOf(day), status: 'requested', overtime_minutes: 0,
  })));
}
