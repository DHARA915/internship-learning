import { formatDay } from '../../utils/date.js';
import { countLeaveDays, countLeaveDaysByMonth, isHolidayOn, isWeeklyOff, monthRange, type LeaveSpan } from '../../utils/leaveCalendar.js';
import { attachmentNeeded, eligibilityProblem, halfDayProblem, noticeProblem } from '../../utils/leavePolicy.js';
import { leaveRequestRepository as repo, type EmployeeContext, type Executor } from '../../repositories/leave/leave.request.repository.js';
import type { LeaveRequestRow, LeaveTypeRow as LeaveType } from '../../types/leave/leave.types.js';

const plural = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;
const monthLabel = (month: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));

type Holidays = Awaited<ReturnType<typeof repo.holidays>>;

/**
 * A type's monthly limit: the days this request counts in each calendar month, added to the employee's other waiting or approved leave of the type in that month
 * (counted with the same rules), may not go over the limit. Returns what to tell the person, or null.
 */
export async function monthlyLimitProblem(executor: Executor, scope: {
  employeeId: number; leaveType: LeaveType; context: EmployeeContext; span: LeaveSpan; exceptId?: number; weeklyOffs: Awaited<ReturnType<typeof repo.weeklyOffs>>;
  limit: number; countsAsLeave: (date: string, holidays: Holidays) => boolean;
}): Promise<string | null> {
  const { employeeId, leaveType, context, span, limit } = scope;
  const first = monthRange(span.start.slice(0, 7)).start;
  const last = monthRange(span.end.slice(0, 7)).end;
  const [others, holidays] = await Promise.all([repo.ofTypeBetween(employeeId, leaveType.id, first, last, scope.exceptId, executor), repo.holidays(context, employeeId, first, last, executor)]);
  const counts = (date: string) => !scope.countsAsLeave(date, holidays);
  const asked = countLeaveDaysByMonth(span, counts);
  const taken = new Map<string, number>();
  for (const other of others) {
    const otherSpan: LeaveSpan = { start: other.start_date, end: other.end_date, startBreakdown: other.start_breakdown, endBreakdown: other.end_breakdown };
    for (const [month, days] of countLeaveDaysByMonth(otherSpan, counts)) taken.set(month, (taken.get(month) ?? 0) + days);
  }
  for (const [month, days] of asked) {
    const already = taken.get(month) ?? 0;
    if (already + days > limit) return `${leaveType.name} allows at most ${plural(limit)} a month. ${monthLabel(month)}: ${plural(already)} already taken or waiting, ${plural(days)} asked.`;
  }
  return null;
}

/**
 * Whether a request still follows the rules of its leave type as they are now. A type's rules can be edited at any time, so a request that waited for a
 * decision may no longer fit them: the approver is told which rule (and cannot approve it), and can reject it or ask the employee to apply again.
 * Notice is counted from the day the request was made, not from today, so a request does not become wrong just by waiting.
 */
export async function requestPolicyProblem(executor: Executor, request: LeaveRequestRow, leaveType: LeaveType): Promise<string | null> {
  const context = await repo.employeeContext(request.employee_id, executor);
  if (!context) return null;
  const span: LeaveSpan = { start: request.start_date, end: request.end_date, startBreakdown: request.start_breakdown, endBreakdown: request.end_breakdown };
  const ineligible = eligibilityProblem(leaveType, { gender: context.gender, date_joining: context.date_joining }, request.start_date, formatDay);
  if (ineligible) return ineligible;
  const madeOn = request.created_at.slice(0, 10);
  const problem = noticeProblem(leaveType, madeOn, request.start_date) ?? halfDayProblem(leaveType, request.start_breakdown, request.end_breakdown, request.start_date === request.end_date);
  if (problem) return problem;
  const [weeklyOffs, holidays] = await Promise.all([repo.weeklyOffs(context.company_id, executor), repo.holidays(context, request.employee_id, span.start, span.end, executor)]);
  const countsAsLeave = (date: string, dates: Holidays) => !((leaveType.exclude_company_leaves && isWeeklyOff(date, weeklyOffs)) || (leaveType.exclude_holidays && dates.some((holiday) => isHolidayOn(date, holiday))));
  const days = countLeaveDays(span, (date) => !countsAsLeave(date, holidays));
  if (leaveType.max_days_per_request && days > leaveType.max_days_per_request) return `${leaveType.name} allows at most ${plural(leaveType.max_days_per_request)} in one request.`;
  if (leaveType.max_days_per_month !== null) {
    const monthly = await monthlyLimitProblem(executor, { employeeId: request.employee_id, leaveType, context, span, exceptId: request.id, weeklyOffs, limit: leaveType.max_days_per_month, countsAsLeave });
    if (monthly) return monthly;
  }
  if (attachmentNeeded(leaveType, days) && !request.attachment_url) {
    return leaveType.require_attachment ? `${leaveType.name} needs an attachment.` : `${leaveType.name} needs an attachment for more than ${plural(leaveType.attachment_after_days ?? 0)}.`;
  }
  return null;
}
