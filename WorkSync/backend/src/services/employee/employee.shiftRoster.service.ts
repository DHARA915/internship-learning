import { PERMISSION_KEYS } from '../../constants/permissions.js';
import { AppError } from '../../utils/AppError.js';
import { toCsv } from '../../utils/csv.js';
import { formatDay, today } from '../../utils/date.js';
import { addDays, stepIndexOn, weekdayOf } from '../../utils/rotation.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { shiftRosterRepository as repo, type RosterEmployee } from '../../repositories/employee/employee.shiftRoster.repository.js';
import { MAX_ROSTER_DAYS, shiftRosterEntrySchema, type ShiftRosterQuery } from '../../validators/employee/employee.shiftRoster.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

type Actor = { userId: number | null; access: ResolvedAccess; ip?: string | null };
const shiftRosterPermissions = PERMISSION_KEYS.shiftRoster;
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

export type RosterSource = 'roster' | 'request' | 'rotation' | 'regular';
export interface RosterCell {
  date: string;
  shift_id: number | null;
  shift_name: string | null;
  off: boolean;
  source: RosterSource;
  start_time: string | null;
  end_time: string | null;
}
export interface RosterRow { employee: Omit<RosterEmployee, 'shift_id'>; cells: RosterCell[] }

/** Monday to Sunday of the week `date` is in. */
function weekOf(date: string): [string, string] {
  const back = (['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).indexOf(weekdayOf(date) as 'monday');
  const monday = addDays(date, -back);
  return [monday, addDays(monday, 6)];
}

/** Every day from `from` to `to`, inclusive. */
function daysBetween(from: string, toDate: string) {
  const out: string[] = [];
  for (let date = from; date <= toDate; date = addDays(date, 1)) out.push(date);
  return out;
}

function range(queryBuilder: { date_from?: string; date_to?: string }) {
  const [monday, sunday] = weekOf(today());
  const from = queryBuilder.date_from ?? monday;
  const until = queryBuilder.date_to ?? (queryBuilder.date_from ? addDays(queryBuilder.date_from, 6) : sunday);
  const errors: Record<string, string> = {};
  if (until < from) errors.date_to = 'To date must be on or after the from date';
  else if (daysBetween(from, until).length > MAX_ROSTER_DAYS) errors.date_to = `Choose at most ${MAX_ROSTER_DAYS} days`;
  if (Object.keys(errors).length) throw invalid(errors);
  return { from, to: until, days: daysBetween(from, until) };
}

/** Employee → Work Schedules → Shift Roster. Per day: a roster change, else an approved request, else the rotation, else the employee's shift. */
export const shiftRosterService = {
  async list(access: ResolvedAccess, queryBuilder: ShiftRosterQuery) {
    const ctx = accessService.require(access, shiftRosterPermissions.view);
    const { from, to: until, days } = range(queryBuilder);
    const { rows: employees, total } = await repo.employees(queryBuilder, ctx);
    const ids = employees.map((employee) => employee.id);
    const [requests, rotations, overrides, shifts, schedules, editCtxScope] = await Promise.all([
      repo.requests(ids, from, until), repo.rotations(ids, from), repo.overrides(ids, from, until), repo.shifts(), repo.schedules(),
      Promise.resolve(accessService.scopeOf(access, shiftRosterPermissions.edit)),
    ]);
    const shiftName = new Map(shifts.map((shift) => [shift.id, shift.name]));
    const times = new Map(schedules.map((schedule) => [`${schedule.shift_id}:${schedule.day}`, schedule]));
    const scheduled = new Set(schedules.map((schedule) => schedule.shift_id));
    const override = new Map(overrides.map((currentOverride) => [`${currentOverride.employee_id}:${currentOverride.roster_date}`, currentOverride]));
    const editable = editCtxScope ? await repo.inScope(ids, { scope: editCtxScope, employeeId: access.employeeId }) : new Set<number>();
    // Your own days are set by someone above you (Super Admin aside).
    if (!access.all && access.employeeId) editable.delete(access.employeeId);
    const date0 = today();

    const rows: RosterRow[] = employees.map((employee) => {
      const { shift_id: regular, ...person } = employee;
      const myRequests = requests.filter((request) => request.employee_id === employee.id || request.reallocate_to === employee.id);
      const myRotations = rotations.filter((rotation) => rotation.employee_id === employee.id);
      const cells = days.map((date): RosterCell => {
        let shiftId: number | null = regular;
        let source: RosterSource = 'regular';
        const own = override.get(`${employee.id}:${date}`);
        if (own) { shiftId = own.shift_id; source = 'roster'; } else {
          const req = myRequests.find((myRequest) => myRequest.requested_date <= date && (myRequest.is_permanent || (myRequest.requested_till ?? '') >= date));
          const rot = myRotations.find((myRotation) => date >= myRotation.start_date && (!myRotation.archived_on || date < myRotation.archived_on) && myRotation.steps.length);
          if (req) { shiftId = req.employee_id === employee.id ? req.shift_id : req.previous_shift_id; source = 'request'; } else if (rot) {
            shiftId = rot.steps[stepIndexOn(rot, date, rot.steps.length)] ?? regular; source = 'rotation';
          }
        }
        const sched = shiftId ? times.get(`${shiftId}:${weekdayOf(date)}`) : undefined;
        // A shift with a weekly schedule is off on the days it has none; no shift (or no schedule at all) never shows OFF by itself.
        const off = own ? shiftId === null : !!shiftId && scheduled.has(shiftId) && !sched;
        return {
          date, shift_id: off ? null : shiftId, shift_name: off ? null : (shiftId ? (shiftName.get(shiftId) ?? null) : null), off, source,
          start_time: sched?.start_time ?? null, end_time: sched?.end_time ?? null,
        };
      });
      return { employee: person, cells };
    });
    return {
      date_from: from, date_to: until, days, rows, total, page: queryBuilder.page, per_page: queryBuilder.per_page, shifts,
      /** Which rows the viewer may change, and from which day (past days are history). */
      editable_ids: [...editable], editable_from: date0,
    };
  },

  /** Sets (or clears) the roster for one employee on a day or range. Past days can't be changed. */
  async edit(actor: Actor, body: unknown) {
    const input = shiftRosterEntrySchema.parse(body);
    await accessService.requireReach(actor.access, shiftRosterPermissions.edit, [input.employee_id]);
    const errors: Record<string, string> = {};
    if (!actor.access.all && input.employee_id === actor.access.employeeId) errors.employee_id = "You can't change your own roster. Your reporting manager or HR does that.";
    const until = input.date_to ?? input.date_from;
    const emp = await repo.employee(input.employee_id);
    if (!emp) errors.employee_id = 'This employee no longer exists';
    else if (!emp.is_active) errors.employee_id = `${emp.name} is no longer active`;
    if (until < input.date_from) errors.date_to = 'To date must be on or after the from date';
    else if (daysBetween(input.date_from, until).length > MAX_ROSTER_DAYS) errors.date_to = `Choose at most ${MAX_ROSTER_DAYS} days`;
    if (input.date_from < today()) errors.date_from = `${formatDay(input.date_from)} has passed. Only today and later days can be changed`;
    if (!input.clear && input.shift_id && !(await repo.shiftExists(input.shift_id))) errors.shift_id = 'This shift no longer exists';
    if (Object.keys(errors).length) throw invalid(errors);
    const dates = daysBetween(input.date_from, until);
    if (input.clear) await repo.clearEntries(input.employee_id, dates);
    else await repo.setEntries(input.employee_id, dates, input.shift_id, actor.userId);
    await auditService.record({ actorId: actor.userId, action: `employee.shift_roster.${input.clear ? 'cleared' : 'updated'}`, targetType: 'shift_roster',
      targetId: input.employee_id, ip: actor.ip ?? null, details: { from: input.date_from, to: until, shift_id: input.clear ? undefined : input.shift_id } });
    return { updated: dates.length };
  },

  async options(access: ResolvedAccess) {
    const ctx = accessService.require(access, shiftRosterPermissions.edit);
    return { employees: await repo.editable(ctx), shifts: await repo.shifts() };
  },

  async exportCsv(access: ResolvedAccess, queryBuilder: ShiftRosterQuery) {
    accessService.require(access, shiftRosterPermissions.export);
    const data = await this.list(access, { ...queryBuilder, page: 1, per_page: 200 });
    const cols: [string, (rosterRow: RosterRow) => unknown][] = [
      ['Employee', (rosterRow) => rosterRow.employee.name], ['Badge ID', (rosterRow) => rosterRow.employee.badge_id], ['Department', (rosterRow) => rosterRow.employee.department],
      ...data.days.map((day, index): [string, (rosterRow: RosterRow) => unknown] => [day, (rosterRow) => (rosterRow.cells[index]!.off ? 'OFF' : rosterRow.cells[index]!.shift_name)]),
    ];
    return toCsv<RosterRow>(cols, data.rows);
  },
};
