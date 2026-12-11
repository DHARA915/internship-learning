import { addDays, countLeaveDays, eachDate, isHolidayOn, isWeeklyOff, type Breakdown, type HolidayDates, type WeeklyOffRule } from '../utils/leaveCalendar.js';

/**
 * Demo leave for every role and every condition (development only). Pure: it gets today's date and the people / types of the database and returns what to
 * write, so the figures can be checked without a database (see tests/unit/demoLeave.test.ts). Dates are relative to today so the demo always has leave that is
 * ongoing, coming up and long past. Balances and the ledger are worked out here the same way approving and cancelling a request does.
 */
export type DemoStatus = 'requested' | 'approved' | 'rejected' | 'cancelled';
export type Decider = 'manager' | 'hrManager' | 'hrExecutive' | 'admin' | 'system';

export interface DemoPeople {
  /** The demo accounts' employees. `reports` are the manager's other direct reports, `others` everybody else (other departments). */
  employee: number; manager: number; hrManager: number; hrExecutive: number; reports: number[]; others: number[];
}
export interface DemoLeaveType {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; exclude_company_leaves: boolean; exclude_holidays: boolean;
  /** A certificate is attached when the type always needs one, or the request is longer than `attachment_after_days` (a sick leave over a weekend counts its weekend days). */
  require_attachment?: boolean; attachment_after_days?: number | null;
}
export interface DemoContext {
  today: string; people: DemoPeople; types: DemoLeaveType[]; weeklyOffs: WeeklyOffRule[]; holidays: HolidayDates[];
}

export interface DemoRequest {
  employeeId: number; leaveTypeId: number; start: string; end: string; startPart: Breakdown; endPart: Breakdown; days: number; description: string;
  status: DemoStatus; decider: Decider | null; decidedAt: string | null; reason: string | null; createdAt: string; attachment: boolean;
}
export interface DemoLedgerRow { requestIndex: number | null; change: number; reason: 'carryforward' | 'adjusted' | 'used' | 'refunded'; after: number; note: string | null; at: string }
export interface DemoBalance { employeeId: number; leaveTypeId: number; assigned: number; carry: number; used: number; carryExpiresOn: string | null; ledger: DemoLedgerRow[] }
export interface DemoLeave { requests: DemoRequest[]; balances: DemoBalance[] }

interface Scenario {
  who: 'employee' | 'manager' | 'hrManager' | 'hrExecutive' | `report${number}` | `other${number}`;
  type: string; from: number; /** Working days (Monday to Friday) the leave runs; default 1. */ length?: number; startPart?: Breakdown; endPart?: Breakdown;
  status: DemoStatus; decider?: Decider; reason?: string; description: string; attachment?: boolean;
  /** Approved, then cancelled: the days were spent and are given back. */
  cancelledAfterApproval?: boolean; createdDaysAgo?: number;
}
interface Setup { who: Scenario['who']; type: string; carry?: number; expiresInDays?: number; adjust?: number; note?: string }

const A = 'Annual Leave', S = 'Sick Leave', C = 'Casual Leave', U = 'Unpaid Leave', CO = 'Compensatory Off', M = 'Medical Leave', MA = 'Marriage Leave';

/** Carried-forward days and HR's adjustments that give some balances a history beyond "assigned". */
const SETUPS: Setup[] = [
  { who: 'employee', type: A, carry: 3 },
  { who: 'manager', type: A, carry: 5 },
  { who: 'report0', type: M, carry: 2, expiresInDays: 5 },
  { who: 'report1', type: C, adjust: 2, note: 'HR added 2 days for covering a weekend release' },
  { who: 'hrExecutive', type: S, adjust: -1, note: 'Correction: one sick day was entered twice' },
  // A balance for the people whose request is still waiting (no approved leave yet gives them one), so HR can approve it.
  { who: 'report2', type: MA },
];

/** Every status, role and rule the leave pages handle. Offsets are days from today; the start is moved to the nearest working day and the leave runs `length` working days. */
const SCENARIOS: Scenario[] = [
  // Hannah Kim: the employee demo account (her manager is the Manager demo account).
  { who: 'employee', type: A, from: -21, length: 2, status: 'approved', decider: 'manager', description: 'Family wedding', createdDaysAgo: 28 },
  { who: 'employee', type: S, from: 0, status: 'approved', decider: 'manager', description: 'Fever, doctor advised rest', createdDaysAgo: 0 },
  { who: 'employee', type: A, from: 9, length: 4, status: 'approved', decider: 'manager', description: 'Trip with family', createdDaysAgo: 6 },
  { who: 'employee', type: C, from: 5, status: 'requested', description: 'Bank work', createdDaysAgo: 1 },
  { who: 'employee', type: A, from: 16, startPart: 'first_half', status: 'requested', description: 'Dentist in the morning', createdDaysAgo: 2 },
  { who: 'employee', type: A, from: -10, length: 2, status: 'rejected', decider: 'manager', reason: 'Month-end release. Please pick another week.', description: 'Short break', createdDaysAgo: 14 },
  { who: 'employee', type: C, from: 30, status: 'cancelled', description: 'Cancelled: plans changed', createdDaysAgo: 3 },
  { who: 'employee', type: A, from: 20, status: 'approved', decider: 'manager', cancelledAfterApproval: true, description: 'Cancelled after approval: days given back', createdDaysAgo: 8 },
  { who: 'employee', type: C, from: -3, endPart: 'full', startPart: 'second_half', status: 'approved', decider: 'manager', description: 'Left after lunch', createdDaysAgo: 5 },
  { who: 'employee', type: U, from: -14, status: 'approved', decider: 'manager', description: 'Personal errand (unpaid, no balance)', createdDaysAgo: 18 },
  { who: 'employee', type: CO, from: -7, status: 'approved', decider: 'system', description: 'Worked last Saturday (needs no approval)', createdDaysAgo: 7 },
  { who: 'employee', type: M, from: -30, length: 3, status: 'approved', decider: 'manager', attachment: true, description: 'Surgery recovery, certificate attached', createdDaysAgo: 34 },
  // Daniel Nguyen: the manager demo account (his own leave is decided by HR).
  { who: 'manager', type: A, from: 20, length: 5, status: 'approved', decider: 'hrManager', description: 'Annual holiday', createdDaysAgo: 10 },
  { who: 'manager', type: C, from: 7, status: 'requested', description: 'Visa appointment', createdDaysAgo: 1 },
  { who: 'manager', type: A, from: -25, length: 2, status: 'rejected', decider: 'hrManager', reason: 'Quarter-end planning needs you in office.', description: 'Long weekend', createdDaysAgo: 30 },
  // Olivia Bennett (HR manager, decided by admin) and Ahmed Hassan (HR executive, decided by the HR manager).
  { who: 'hrManager', type: A, from: 25, length: 2, status: 'requested', description: 'Family visit', createdDaysAgo: 2 },
  { who: 'hrManager', type: S, from: -6, status: 'approved', decider: 'admin', description: 'Migraine', createdDaysAgo: 6 },
  { who: 'hrExecutive', type: A, from: 12, length: 2, status: 'requested', description: 'Moving house', createdDaysAgo: 3 },
  { who: 'hrExecutive', type: C, from: -8, status: 'approved', decider: 'hrManager', description: 'Car service', createdDaysAgo: 9 },
  { who: 'hrExecutive', type: S, from: -18, status: 'rejected', decider: 'hrManager', reason: 'Please attach a medical certificate and apply again.', description: 'Cold', createdDaysAgo: 20 },
  { who: 'hrExecutive', type: C, from: 33, status: 'requested', description: 'Bank work', createdDaysAgo: 1 },
  { who: 'hrManager', type: A, from: -35, length: 2, status: 'rejected', decider: 'admin', reason: 'Audit week: please move it by a week.', description: 'Long weekend', createdDaysAgo: 40 },
  { who: 'hrManager', type: C, from: 40, status: 'requested', description: 'Dentist appointment', createdDaysAgo: 1 },
  // Leave types with rules of their own (see the Leave Type form): a one-off type with notice, a certificate someone chose to attach.
  { who: 'employee', type: S, from: -60, length: 3, status: 'approved', decider: 'manager', attachment: true, description: 'Viral infection: three days, certificate attached', createdDaysAgo: 63 },
  { who: 'other5', type: MA, from: -150, length: 5, status: 'approved', decider: 'hrManager', description: 'Marriage', createdDaysAgo: 170 },
  { who: 'report2', type: MA, from: 30, length: 5, status: 'requested', description: 'Marriage (asked 7+ days ahead)', createdDaysAgo: 2 },
  { who: 'report1', type: S, from: 20, length: 3, status: 'requested', attachment: true, description: 'Planned surgery: more than two days, certificate attached', createdDaysAgo: 3 },
  // The manager's other reports: overlaps, a request that can no longer be approved, half days.
  { who: 'report0', type: A, from: 0, length: 3, status: 'approved', decider: 'manager', description: 'Short trip', createdDaysAgo: 9 },
  { who: 'report0', type: M, from: -12, status: 'approved', decider: 'manager', attachment: true, description: 'Physiotherapy', createdDaysAgo: 15 },
  { who: 'report1', type: A, from: 4, length: 3, status: 'requested', description: 'Brother\'s engagement', createdDaysAgo: 2 },
  { who: 'report1', type: C, from: 1, status: 'requested', description: 'Passport renewal', createdDaysAgo: 1 },
  { who: 'report2', type: A, from: -15, length: 2, status: 'rejected', decider: 'manager', reason: 'Two people from the team are already off.', description: 'Festival', createdDaysAgo: 20 },
  { who: 'report2', type: S, from: -2, status: 'approved', decider: 'manager', description: 'Stomach infection', createdDaysAgo: 2 },
  { who: 'report3', type: C, from: -20, length: 3, status: 'approved', decider: 'manager', description: 'Cousin\'s wedding', createdDaysAgo: 25 },
  { who: 'report3', type: C, from: -9, length: 2, status: 'approved', decider: 'manager', description: 'Home repairs', createdDaysAgo: 12 },
  { who: 'report3', type: C, from: 8, length: 2, status: 'requested', description: 'Needs 2 days but only 1 is left: cannot be approved', createdDaysAgo: 2 },
  { who: 'report4', type: A, from: 3, startPart: 'second_half', status: 'approved', decider: 'manager', description: 'Afternoon off', createdDaysAgo: 4 },
  { who: 'report4', type: S, from: 9, length: 2, status: 'requested', description: 'Seasonal flu', createdDaysAgo: 0 },
  { who: 'report5', type: A, from: 10, length: 5, status: 'requested', description: 'Overlaps with a colleague\'s approved leave', createdDaysAgo: 3 },
  // Other departments (HR and admin see these; the manager does not).
  { who: 'other0', type: A, from: 2, length: 3, status: 'approved', decider: 'hrManager', description: 'Sales offsite recovery', createdDaysAgo: 6 },
  { who: 'other1', type: S, from: 1, status: 'requested', description: 'Back pain', createdDaysAgo: 0 },
  { who: 'other2', type: C, from: -4, status: 'approved', decider: 'hrManager', description: 'Bank holiday bridge', createdDaysAgo: 7 },
  { who: 'other3', type: A, from: 0, length: 2, status: 'approved', decider: 'hrManager', description: 'Moving to a new flat', createdDaysAgo: 8 },
  { who: 'other4', type: A, from: 6, length: 3, status: 'requested', description: 'Wedding anniversary', createdDaysAgo: 1 },
  { who: 'other5', type: A, from: -12, length: 2, status: 'approved', decider: 'hrManager', description: 'Personal', createdDaysAgo: 20 },
  { who: 'other6', type: S, from: -5, length: 2, status: 'rejected', decider: 'hrManager', reason: 'Please attach a medical certificate and apply again.', description: 'Not well', createdDaysAgo: 5 },
];
/** Approved leave through the year, one or two a month, so the dashboards' "year by month" charts show a real year for a team and for everyone. */
const HISTORY: Scenario[] = ([
  { who: 'report0', type: A, from: -330, length: 2, status: 'approved', decider: 'manager', description: 'New year break' },
  { who: 'other0', type: A, from: -300, length: 3, status: 'approved', decider: 'hrManager', description: 'Family function' },
  { who: 'report1', type: A, from: -270, length: 3, status: 'approved', decider: 'manager', description: 'Spring trip' },
  { who: 'other1', type: A, from: -240, length: 2, status: 'approved', decider: 'hrManager', description: 'House shifting' },
  { who: 'report2', type: S, from: -210, length: 2, status: 'approved', decider: 'manager', description: 'Viral fever' },
  { who: 'hrManager', type: A, from: -200, length: 3, status: 'approved', decider: 'admin', description: 'Summer holiday' },
  { who: 'report3', type: A, from: -180, length: 2, status: 'approved', decider: 'manager', description: 'Cousin\'s graduation' },
  { who: 'hrExecutive', type: A, from: -160, length: 2, status: 'approved', decider: 'hrManager', description: 'Hometown visit' },
  { who: 'other2', type: A, from: -150, length: 5, status: 'approved', decider: 'hrManager', description: 'Vacation' },
  { who: 'report4', type: A, from: -120, length: 4, status: 'approved', decider: 'manager', description: 'Pilgrimage' },
  { who: 'employee', type: S, from: -100, status: 'approved', decider: 'manager', description: 'Flu' },
  { who: 'other3', type: S, from: -95, length: 2, status: 'approved', decider: 'hrManager', description: 'Dental surgery' },
  { who: 'manager', type: A, from: -90, length: 2, status: 'approved', decider: 'hrManager', description: 'Anniversary' },
  { who: 'report5', type: S, from: -65, status: 'approved', decider: 'manager', description: 'Migraine' },
  { who: 'other4', type: C, from: -45, status: 'approved', decider: 'hrManager', description: 'Passport office' },
] satisfies Scenario[]).map((scenario): Scenario => ({ ...scenario, createdDaysAgo: Math.abs(scenario.from) + 5 }));
/** Sick leave is allowed inside the year-end freeze (a restricted period the seeder adds): one approved request shows it. */
const FREEZE_SCENARIO: Scenario = { who: 'other7', type: S, from: 0, status: 'approved', decider: 'hrManager', description: 'Sick during the year-end freeze (allowed for sick leave)', createdDaysAgo: 1 };
export const FREEZE = { start: '2026-12-28', end: '2026-12-31' };

const round = (days: number) => Math.round(days * 10) / 10;

/** The nearest working day (not a weekly off, not a company-wide holiday): forward for today and the future, backward for the past. Leave never starts or ends on any other. */
function workday(date: string, forward: boolean, isOff: (day: string) => boolean): string {
  let moved = date;
  while (isOff(moved)) moved = addDays(moved, forward ? 1 : -1);
  return moved;
}

export function buildDemoLeave(context: DemoContext): DemoLeave {
  const { today, people } = context;
  const isOff = (date: string) => isWeeklyOff(date, context.weeklyOffs) || context.holidays.some((holiday) => isHolidayOn(date, holiday));
  const type = (name: string) => context.types.find((candidate) => candidate.name === name);
  const person = (who: Scenario['who']): number | undefined => {
    if (who === 'employee' || who === 'manager' || who === 'hrManager' || who === 'hrExecutive') return people[who];
    const index = Number(who.replace(/\D/g, ''));
    return who.startsWith('report') ? people.reports[index] : people.others[index];
  };
  const requests: DemoRequest[] = [];
  const balances = new Map<string, DemoBalance>();
  const events: { employeeId: number; leaveTypeId: number; total: number; requestIndex: number; change: number; reason: 'used' | 'refunded'; at: string }[] = [];
  const balanceOf = (employeeId: number, leaveTypeId: number, assigned: number) => {
    const key = `${employeeId}|${leaveTypeId}`;
    if (!balances.has(key)) balances.set(key, { employeeId, leaveTypeId, assigned, carry: 0, used: 0, carryExpiresOn: null, ledger: [] });
    return balances.get(key)!;
  };
  const available = (balance: DemoBalance) => round(balance.assigned + balance.carry - balance.used);

  for (const setup of SETUPS) {
    const employeeId = person(setup.who);
    const leaveType = type(setup.type);
    if (employeeId === undefined || !leaveType || leaveType.total_days <= 0) continue;
    const balance = balanceOf(employeeId, leaveType.id, leaveType.total_days);
    const at = addDays(today, -40);
    if (setup.adjust) { balance.assigned = round(balance.assigned + setup.adjust); balance.ledger.push({ requestIndex: null, change: setup.adjust, reason: 'adjusted', after: available(balance), note: setup.note ?? null, at }); }
    if (setup.carry) {
      balance.carry = setup.carry;
      balance.carryExpiresOn = setup.expiresInDays ? addDays(today, setup.expiresInDays) : null;
      balance.ledger.push({ requestIndex: null, change: setup.carry, reason: 'carryforward', after: available(balance), note: balance.carryExpiresOn ? `Carried forward, expires ${balance.carryExpiresOn}` : 'Carried forward', at });
    }
  }

  for (const scenario of [...SCENARIOS, ...HISTORY, FREEZE_SCENARIO]) {
    const employeeId = person(scenario.who);
    const leaveType = type(scenario.type);
    if (employeeId === undefined || !leaveType) continue;
    const forward = scenario.from >= 0;
    const start = workday(addDays(today, scenario.from), forward, isOff);
    let end = start;
    for (let left = (scenario.length ?? 1) - 1; left > 0; left -= 1) end = workday(addDays(end, 1), true, isOff);
    const span = { start, end, startBreakdown: scenario.startPart ?? 'full', endBreakdown: scenario.endPart ?? 'full' };
    const nonWorking = (date: string) => (leaveType.exclude_company_leaves && isWeeklyOff(date, context.weeklyOffs)) || (leaveType.exclude_holidays && context.holidays.some((holiday) => isHolidayOn(date, holiday)));
    const days = countLeaveDays(span, nonWorking);
    if (days <= 0) continue;
    const createdAt = addDays(today, -(scenario.createdDaysAgo ?? 2));
    const automatic = !leaveType.require_approval;
    const status: DemoStatus = scenario.cancelledAfterApproval ? 'cancelled' : scenario.status;
    const decided = scenario.decider || automatic;
    requests.push({
      employeeId, leaveTypeId: leaveType.id, start, end, startPart: span.startBreakdown, endPart: span.endBreakdown, days, description: scenario.description,
      status, decider: scenario.decider ?? (automatic ? 'system' : null), decidedAt: decided ? addDays(createdAt, scenario.createdDaysAgo === 0 ? 0 : 1) : null,
      reason: scenario.reason ?? (automatic ? 'Approved automatically' : null), createdAt,
      attachment: !!scenario.attachment || !!leaveType.require_attachment || (leaveType.attachment_after_days != null && days > leaveType.attachment_after_days),
    });
    const index = requests.length - 1;
    // Only approval spends days; cancelling approved leave gives them back (a type with no yearly limit keeps no balance).
    if ((scenario.status !== 'approved' && !scenario.cancelledAfterApproval) || leaveType.total_days <= 0) continue;
    const at = requests[index]!.decidedAt ?? createdAt;
    events.push({ employeeId, leaveTypeId: leaveType.id, total: leaveType.total_days, requestIndex: index, change: -days, reason: 'used', at });
    if (scenario.cancelledAfterApproval) events.push({ employeeId, leaveTypeId: leaveType.id, total: leaveType.total_days, requestIndex: index, change: days, reason: 'refunded', at: addDays(at, 1) });
  }
  // The ledger is written in the order things happened, so each row's balance follows from the one before it.
  events.sort((first, second) => first.at.localeCompare(second.at));
  for (const event of events) {
    const balance = balanceOf(event.employeeId, event.leaveTypeId, event.total);
    balance.used = round(balance.used - event.change);
    balance.ledger.push({ requestIndex: event.requestIndex, change: event.change, reason: event.reason, after: available(balance), note: null, at: event.at });
  }
  return { requests, balances: [...balances.values()] };
}

/** Which of a person's non-cancelled, non-rejected leave overlap: a mistake in the scenarios (used by the test). */
export function overlappingLeave(requests: DemoRequest[]): string[] {
  const live = requests.filter((request) => request.status === 'requested' || request.status === 'approved');
  const problems: string[] = [];
  live.forEach((first, index) => live.slice(index + 1).forEach((second) => {
    if (first.employeeId !== second.employeeId) return;
    const clash = eachDate(first.start, first.end).some((date) => date >= second.start && date <= second.end);
    if (clash) problems.push(`${first.employeeId}: ${first.start}..${first.end} / ${second.start}..${second.end}`);
  }));
  return problems;
}
