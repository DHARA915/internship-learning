import { addDays, countLeaveDays, eachDate, isHolidayOn, isWeeklyOff, isoWeekday, type Breakdown, type HolidayDates, type WeeklyOffRule } from '../utils/leaveCalendar.js';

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
}
export interface DemoContext { today: string; people: DemoPeople; types: DemoLeaveType[]; weeklyOffs: WeeklyOffRule[]; holidays: HolidayDates[] }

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

const A = 'Annual Leave', S = 'Sick Leave', C = 'Casual Leave', U = 'Unpaid Leave', CO = 'Compensatory Off', M = 'Medical Leave';

/** Carried-forward days and HR's adjustments that give some balances a history beyond "assigned". */
const SETUPS: Setup[] = [
  { who: 'employee', type: A, carry: 3 },
  { who: 'manager', type: A, carry: 5 },
  { who: 'report0', type: M, carry: 2, expiresInDays: 5 },
  { who: 'report1', type: C, adjust: 2, note: 'HR added 2 days for covering a weekend release' },
  { who: 'hrExecutive', type: S, adjust: -1, note: 'Correction: one sick day was entered twice' },
];

/** Every status, role and rule the leave pages handle. Offsets are days from today; the start is moved to the nearest working day and the leave runs `length` working days. */
const SCENARIOS: Scenario[] = [
  // Hannah Kim: the employee demo account (her manager is the Manager demo account).
  { who: 'employee', type: A, from: -21, length: 2, status: 'approved', decider: 'manager', description: 'Family wedding', createdDaysAgo: 28 },
  { who: 'employee', type: S, from: 0, status: 'approved', decider: 'manager', description: 'Fever, doctor advised rest', createdDaysAgo: 0 },
  { who: 'employee', type: A, from: 9, length: 5, status: 'approved', decider: 'manager', description: 'Trip with family', createdDaysAgo: 6 },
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
/** Sick leave is allowed inside the year-end freeze (a restricted period the seeder adds): one approved request shows it. */
const FREEZE_SCENARIO: Scenario = { who: 'other7', type: S, from: 0, status: 'approved', decider: 'hrManager', description: 'Sick during the year-end freeze (allowed for sick leave)', createdDaysAgo: 1 };
export const FREEZE = { start: '2026-12-28', end: '2026-12-31' };

const isoDay = (date: string) => isoWeekday(date);
const round = (days: number) => Math.round(days * 10) / 10;

/** The nearest Monday to Friday: forward for today and the future, backward for the past. */
function workday(date: string, forward: boolean): string {
  let moved = date;
  while (isoDay(moved) >= 6) moved = addDays(moved, forward ? 1 : -1);
  return moved;
}

export function buildDemoLeave(context: DemoContext): DemoLeave {
  const { today, people } = context;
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

  for (const scenario of [...SCENARIOS, FREEZE_SCENARIO]) {
    const employeeId = person(scenario.who);
    const leaveType = type(scenario.type);
    if (employeeId === undefined || !leaveType) continue;
    const forward = scenario.from >= 0;
    const start = workday(addDays(today, scenario.from), forward);
    let end = start;
    for (let left = (scenario.length ?? 1) - 1; left > 0; left -= 1) end = workday(addDays(end, 1), true);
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
      reason: scenario.reason ?? (automatic ? 'Approved automatically' : null), createdAt, attachment: !!scenario.attachment,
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
