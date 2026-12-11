import path from 'node:path';
import type { Knex } from 'knex';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { companyToday } from '../../utils/companyTime.js';
import { WEEKDAY_NAMES, addDays, countLeaveDays, isHolidayOn, isoWeekday, isWeeklyOff, rangesOverlap, spansConflict, type LeaveSpan } from '../../utils/leaveCalendar.js';
import { attachmentNeeded, eligibilityProblem, halfDayProblem, noticeProblem } from '../../utils/leavePolicy.js';
import { formatDay } from '../../utils/date.js';
import { discardUpload, removeUpload } from '../../utils/removeUpload.js';
import { accessService } from '../access/access.service.js';
import { connection, leaveRequestRepository as repo, type Executor } from '../../repositories/leave/leave.request.repository.js';
import { leaveTypeRepository as typeRepo } from '../../repositories/leave/leave.leaveType.repository.js';
import { leaveRequestSchema, type LeaveRequestInput, type MyRequestQuery, type PreviewQuery } from '../../validators/leave/leave.request.validator.js';
import type { LeaveRequest, LeaveRequestRow, LeaveTypeRow as LeaveType } from '../../types/leave/leave.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { shapeRequest } from './leave.request.mapper.js';
import { monthlyLimitProblem } from './leave.policy.service.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';

const keys = PERMISSION_KEYS.myLeaveRequest;
const NOT_FOUND = 'Leave request not found';
/** An employee may apply for leave that began up to this many days ago (a sick day reported afterwards), and up to a year ahead. */
const MAX_BACKDATE_DAYS = 7;
const MAX_AHEAD_DAYS = 366;
const MAX_SPAN_DAYS = 366;
/** Multipart form: `data` (JSON) and an optional `attachment` file. */
type FormBody = { data?: unknown; file?: Express.Multer.File };

const fileUrl = (file: Express.Multer.File) => `/uploads/leave-requests/${path.basename(file.path)}`;
const dropFile = (file?: Express.Multer.File) => file && discardUpload(file);
const plural = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** The signed-in employee. Leave is always asked for in one's own name, so a login without an employee record (Super Admin) cannot. */
function ownerOf(access: ResolvedAccess): number {
  if (access.employeeId === null) throw AppError.forbidden('Only an employee can apply for leave');
  return access.employeeId;
}

function toRequest(row: LeaveRequestRow, access: ResolvedAccess): LeaveRequest {
  const can = (key: string) => accessService.can(access, key);
  const started = row.start_date <= companyToday();
  return {
    ...shapeRequest(row),
    can: {
      // Edit and delete only while the request waits: once it is approved or rejected it is final (an approved one that has not started can still be cancelled).
      edit: can(keys.edit) && row.status === 'requested',
      // A waiting request can always be withdrawn; an approved one only before it starts (after that HR cancels it).
      cancel: can(keys.edit) && (row.status === 'requested' || (row.status === 'approved' && !started)),
      delete: can(keys.delete) && row.status === 'requested',
    },
  };
}

interface Checked { days: number; availableDays: number | null; errors: Record<string, string>; leaveType: LeaveType | null }
interface CheckOptions { exceptId?: number; /** The form is still being filled: the attachment is not asked for yet. */ preview?: boolean; hasAttachment?: boolean }

/**
 * Every rule a leave request must pass, in one place (the live preview and the real save use the same one): the type, the dates, the days it counts
 * (weekly offs and holidays skipped when the type says so, half days as 0.5), the longest request, restricted periods, the employee's own leave, and the
 * free days of the balance (what is left, minus what their waiting requests hold back). Problems are keyed by the field they belong under.
 */
async function check(executor: Executor, employeeId: number, input: Pick<LeaveRequestInput, 'leave_type_id' | 'start_date' | 'end_date' | 'start_breakdown' | 'end_breakdown'>, options: CheckOptions): Promise<Checked> {
  const errors: Record<string, string> = {};
  const failed = (leaveType: LeaveType | null): Checked => ({ days: 0, availableDays: null, errors, leaveType });
  const context = await repo.employeeContext(employeeId, executor);
  if (!context?.is_active) throw AppError.forbidden('Only an active employee can apply for leave');
  const leaveType = await typeRepo.findById(input.leave_type_id);
  if (!leaveType) { errors.leave_type_id = 'This leave type no longer exists'; return failed(null); }
  if (!leaveType.is_active) { errors.leave_type_id = 'This leave type is archived and cannot be used'; return failed(leaveType); }
  // Who the type is open to (gender, length of service): a problem of the type for this person, so nothing else is worked out.
  const ineligible = eligibilityProblem(leaveType, { gender: context.gender, date_joining: context.date_joining }, input.start_date, formatDay);
  if (ineligible) { errors.leave_type_id = ineligible; return failed(leaveType); }

  // The bounds come first, so a silly date can never make us walk through thousands of days.
  const today = companyToday();
  if (input.start_date < addDays(today, -MAX_BACKDATE_DAYS)) errors.start_date = `You can apply for leave that began up to ${MAX_BACKDATE_DAYS} days ago, not earlier`;
  if (input.end_date > addDays(today, MAX_AHEAD_DAYS)) errors.end_date = 'Leave can be asked for up to a year ahead';
  if (!errors.start_date && !errors.end_date && addDays(input.start_date, MAX_SPAN_DAYS) < input.end_date) errors.end_date = `A request can cover at most ${MAX_SPAN_DAYS} days`;
  if (input.end_date < input.start_date) errors.end_date = 'End date cannot be before the start date';
  const oneDay = input.start_date === input.end_date;
  const early = noticeProblem(leaveType, today, input.start_date);
  if (early) errors.start_date = early;
  const halfDay = halfDayProblem(leaveType, input.start_breakdown, input.end_breakdown, oneDay);
  if (halfDay) errors.start_date ??= halfDay;
  if (Object.keys(errors).length) return failed(leaveType);

  const span: LeaveSpan = { start: input.start_date, end: input.end_date, startBreakdown: input.start_breakdown, endBreakdown: input.end_breakdown };
  const [weeklyOffs, holidays, restricted, occupied] = await Promise.all([
    repo.weeklyOffs(context.company_id, executor), repo.holidays(context, employeeId, span.start, span.end, executor),
    repo.restrictedPeriods(context, span.start, span.end, executor), repo.occupied(employeeId, span.start, span.end, options.exceptId, executor),
  ]);
  // Leave can never start or end on a weekly off or a holiday, whatever the type says: those are not working days to ask leave for.
  const nonWorkingReason = (date: string): string | null => {
    if (isWeeklyOff(date, weeklyOffs)) return `a weekly off (${WEEKDAY_NAMES[isoWeekday(date)]})`;
    const holiday = holidays.find((candidate) => isHolidayOn(date, candidate));
    return holiday ? `a holiday (${holiday.name})` : null;
  };
  for (const [field, date] of [['start_date', span.start], ['end_date', span.end]] as const) {
    const reason = nonWorkingReason(date);
    if (reason) errors[field] = `${formatDay(date)} is ${reason}. Leave cannot ${field === 'start_date' ? 'start' : 'end'} on it: choose a working day.`;
  }
  if (Object.keys(errors).length) return failed(leaveType);
  const countsAsLeave = (date: string, dates: typeof holidays) => !((leaveType.exclude_company_leaves && isWeeklyOff(date, weeklyOffs)) || (leaveType.exclude_holidays && dates.some((holiday) => isHolidayOn(date, holiday))));
  const days = countLeaveDays(span, (date) => !countsAsLeave(date, holidays));
  if (days <= 0) errors.start_date = 'No leave day is counted: these dates are weekly offs or holidays';
  else if (leaveType.max_days_per_request && days > leaveType.max_days_per_request) errors.end_date = `${leaveType.name} allows at most ${plural(leaveType.max_days_per_request)} in one request`;
  if (days > 0 && leaveType.max_days_per_month !== null) {
    const problem = await monthlyLimitProblem(executor, { employeeId, leaveType, context, span, exceptId: options.exceptId, weeklyOffs, countsAsLeave, limit: leaveType.max_days_per_month });
    if (problem) errors.start_date ??= problem;
  }
  const blocking = restricted.find((period) => rangesOverlap({ start: span.start, end: span.end }, { start: period.start_date, end: period.end_date }) && !period.allowed_leave_type_ids.includes(leaveType.id));
  if (blocking) errors.start_date ??= `Leave cannot be taken from ${formatDay(blocking.start_date)} to ${formatDay(blocking.end_date)} (${blocking.title})`;
  const clash = occupied.find((other) => spansConflict(span, { start: other.start_date, end: other.end_date, startBreakdown: other.start_breakdown, endBreakdown: other.end_breakdown }));
  if (clash) errors.start_date ??= `You already have ${clash.leave_type_name} from ${formatDay(clash.start_date)} to ${formatDay(clash.end_date)}`;

  // A type with a yearly limit spends from the employee's balance; one without a limit (unpaid leave) has no balance to check.
  let availableDays: number | null = null;
  if (leaveType.total_days > 0) {
    const balance = await repo.balanceOf(employeeId, leaveType.id, executor);
    if (!balance) errors.leave_type_id = `You have no ${leaveType.name} balance yet. Ask HR to assign it.`;
    else {
      availableDays = balance.total_days - balance.used_days - (await repo.waitingDays(employeeId, leaveType.id, options.exceptId, executor));
      if (days > availableDays) errors.leave_type_id = `You have ${plural(Math.max(availableDays, 0))} left, you asked for ${plural(days)}`;
    }
  }
  if (!options.preview && attachmentNeeded(leaveType, days) && !options.hasAttachment) {
    errors.attachment = leaveType.require_attachment ? `${leaveType.name} needs an attachment` : `${leaveType.name} needs an attachment for more than ${plural(leaveType.attachment_after_days ?? 0)}`;
  }
  return { days, availableDays, errors, leaveType };
}

function parseForm(data: unknown): LeaveRequestInput {
  let body = data;
  if (typeof data === 'string') {
    try { body = JSON.parse(data); } catch { throw AppError.badRequest('Invalid form data'); }
  }
  return leaveRequestSchema.parse(body);
}

async function findOwn(access: ResolvedAccess, id: number, executor: Executor = connection): Promise<LeaveRequestRow> {
  const request = await repo.findById(id, executor);
  if (!request || request.employee_id !== access.employeeId) throw AppError.notFound(NOT_FOUND);
  return request;
}

/** Leave → My Leave Requests: always the signed-in employee's own. Apply, change while waiting (or after a rejection), cancel, delete. */
export const leaveRequestService = {
  async list(access: ResolvedAccess, query: MyRequestQuery) {
    accessService.require(access, keys.view);
    if (access.employeeId === null) return { data: [], total: 0, page: query.page, per_page: query.per_page };
    const { rows, total } = await repo.list(access.employeeId, query);
    return { data: rows.map((row) => toRequest(row, access)), total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return toRequest(await findOwn(access, id), access);
  },

  /** The live check under the form: how many days the dates count, how many the balance has, and the first problem under each field. */
  async preview(access: ResolvedAccess, query: PreviewQuery) {
    accessService.require(access, keys.view);
    const { days, availableDays, errors } = await check(connection, ownerOf(access), query, { exceptId: query.exclude_id, preview: true });
    return { days, available_days: availableDays, errors };
  },

  /** Apply. A leave type that needs no approval is approved straight away and takes its days at once. */
  async create(actor: Actor, { data, file }: FormBody) {
    try {
      accessService.require(actor.access, keys.create);
      const employeeId = ownerOf(actor.access);
      const input = parseForm(data);
      const type = await typeRepo.findById(input.leave_type_id);
      const id = await repo.transaction(async (trx) => {
        if (type && type.total_days > 0) await repo.lockBalance(employeeId, type.id, trx);
        const { days, errors, leaveType } = await check(trx, employeeId, input, { hasAttachment: !!file });
        if (Object.keys(errors).length || !leaveType) throw invalid(errors);
        return save(trx, actor, null, { input, days, leaveType, employeeId, attachment: file ? { url: fileUrl(file), name: file.originalname.slice(0, 255) } : null });
      });
      await audit(actor, 'my_request', 'create', id, { leave_type_id: input.leave_type_id, start_date: input.start_date, end_date: input.end_date });
      leaveChanged();
      return this.get(actor.access, id);
    } catch (error) {
      dropFile(file);
      throw error;
    }
  },

  /** Change a waiting request, before anyone has decided it. Checked from scratch, as if it were new. */
  async update(actor: Actor, id: number, { data, file }: FormBody) {
    try {
      accessService.require(actor.access, keys.edit);
      const employeeId = ownerOf(actor.access);
      const before = await findOwn(actor.access, id);
      if (before.status !== 'requested') throw AppError.conflict('Only a request that is still waiting can be changed. Once it is approved or rejected it is final: apply again if needed.');
      const input = parseForm(data);
      const type = await typeRepo.findById(input.leave_type_id);
      await repo.transaction(async (trx) => {
        if ((await repo.lockStatus(id, trx)) !== before.status) throw AppError.conflict('This request was just changed. Reload and try again.');
        if (type && type.total_days > 0) await repo.lockBalance(employeeId, type.id, trx);
        const keepsAttachment = !!before.attachment_url && !input.remove_attachment;
        const { days, errors, leaveType } = await check(trx, employeeId, input, { exceptId: id, hasAttachment: !!file || keepsAttachment });
        if (Object.keys(errors).length || !leaveType) throw invalid(errors);
        const attachment = file ? { url: fileUrl(file), name: file.originalname.slice(0, 255) } : keepsAttachment ? undefined : null;
        await save(trx, actor, id, { input, days, leaveType, employeeId, attachment });
      });
      if (file || input.remove_attachment) removeUpload(before.attachment_url);
      await audit(actor, 'my_request', 'update', id, { leave_type_id: input.leave_type_id, start_date: input.start_date, end_date: input.end_date });
      leaveChanged();
      return this.get(actor.access, id);
    } catch (error) {
      dropFile(file);
      throw error;
    }
  },

  /** Withdraw: a waiting request just stops; an approved one that has not started gives its days back. Leave that already started is HR's to cancel. */
  async cancel(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const request = await findOwn(actor.access, id);
    if (request.status === 'approved' && request.start_date <= companyToday()) throw AppError.forbidden('Leave that has already started can only be cancelled by HR');
    if (request.status !== 'requested' && request.status !== 'approved') throw AppError.conflict('This request is already closed');
    await repo.transaction(async (trx) => {
      const status = await repo.lockStatus(id, trx);
      if (status !== request.status) throw AppError.conflict('This request was just changed. Reload and try again.');
      if (status === 'approved') await repo.refund(request, actor.userId, trx);
      await repo.update(id, { status: 'cancelled', decided_by: actor.userId, decided_at: new Date(), decision_reason: null }, trx);
    });
    await audit(actor, 'my_request', 'cancel', id, { was: request.status, days: request.days });
    leaveChanged();
    return toRequest(await findOwn(actor.access, id), actor.access);
  },

  /** Delete a request that is still waiting. Once it is approved or rejected it stays in the history. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const request = await findOwn(actor.access, id);
    if (request.status !== 'requested') throw AppError.conflict(request.status === 'approved' ? 'An approved request cannot be deleted. Cancel it first if it has not started: its days go back to your balance.' : 'Only a request that is still waiting can be deleted. Once it is approved or rejected it stays in your history.');
    await repo.remove(id);
    removeUpload(request.attachment_url);
    await audit(actor, 'my_request', 'delete', id, { status: request.status, start_date: request.start_date });
    leaveChanged();
    return { id };
  },

  /** Download check for an attachment: the employee who made the request, and whoever may see that employee's leave requests (their manager, HR); Super Admin too. */
  async requireFileAccess(access: ResolvedAccess, url: string) {
    const owner = await repo.attachmentOwner(url);
    if (owner === undefined) throw AppError.notFound();
    if (access.all || (owner === access.employeeId && accessService.can(access, keys.view))) return;
    if (owner !== access.employeeId && accessService.can(access, PERMISSION_KEYS.leaveRequest.view)) {
      await accessService.requireReach(access, PERMISSION_KEYS.leaveRequest.view, [owner]);
      return;
    }
    throw AppError.forbidden();
  },
};

interface SaveParams {
  input: LeaveRequestInput; days: number; leaveType: LeaveType; employeeId: number;
  /** undefined = keep the saved file, null = none, an object = a new file. */
  attachment?: { url: string; name: string } | null;
}

/** Writes a new request (`id` null) or the changes to one, in the caller's transaction. A type without approval is approved now and spends its days. */
async function save(trx: Knex.Transaction, actor: Actor, id: number | null, { input, days, leaveType, employeeId, attachment }: SaveParams): Promise<number> {
  const automatic = !leaveType.require_approval;
  const row = {
    employee_id: employeeId, leave_type_id: input.leave_type_id, start_date: input.start_date, end_date: input.end_date, start_breakdown: input.start_breakdown, end_breakdown: input.end_breakdown,
    days, description: input.description, status: automatic ? 'approved' as const : 'requested' as const,
    // Sent (again) means no decision yet; an automatic approval is recorded as such.
    decided_by: null, decided_at: automatic ? new Date() : null, decision_reason: automatic ? 'Approved automatically' : null,
    ...(attachment === undefined ? {} : { attachment_url: attachment?.url ?? null, attachment_name: attachment?.name ?? null }),
  };
  const requestId = id ?? await repo.insert(row, trx);
  if (id) await repo.update(id, row, trx);
  if (automatic) await repo.deduct({ id: requestId, employee_id: employeeId, leave_type_id: input.leave_type_id, days, start_date: input.start_date, end_date: input.end_date }, actor.userId, trx);
  return requestId;
}
