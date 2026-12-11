import { describe, expect, it } from 'vitest';
import { buildDemoLeave, overlappingLeave, type DemoContext } from '../../src/database/demo-leave.js';
import { addDays, countLeaveDaysByMonth, isHolidayOn, isWeeklyOff } from '../../src/utils/leaveCalendar.js';

/** The types as the seeders write them, with the rules the Leave Type form can set (monthly limit, notice, half days, certificate). */
const POLICY = { allow_half_day: true, min_notice_days: 0, min_service_months: 0, max_days_per_month: null as number | null, attachment_after_days: null as number | null, require_attachment: false, max_days_per_request: null as number | null };
const TYPES = [
  { id: 1, name: 'Annual Leave', payment: 'paid' as const, total_days: 20, require_approval: true, exclude_company_leaves: true, exclude_holidays: true, ...POLICY, min_notice_days: 3 },
  { id: 2, name: 'Sick Leave', payment: 'paid' as const, total_days: 9, require_approval: true, exclude_company_leaves: false, exclude_holidays: false, ...POLICY },
  { id: 3, name: 'Casual Leave', payment: 'paid' as const, total_days: 6, require_approval: true, exclude_company_leaves: true, exclude_holidays: true, ...POLICY, max_days_per_request: 3 },
  { id: 4, name: 'Unpaid Leave', payment: 'unpaid' as const, total_days: 0, require_approval: true, exclude_company_leaves: true, exclude_holidays: true, ...POLICY },
  { id: 5, name: 'Compensatory Off', payment: 'paid' as const, total_days: 4, require_approval: false, exclude_company_leaves: true, exclude_holidays: true, ...POLICY, allow_half_day: false },
  { id: 6, name: 'Medical Leave', payment: 'paid' as const, total_days: 10, require_approval: true, exclude_company_leaves: true, exclude_holidays: true, ...POLICY, require_attachment: true, min_service_months: 3 },
  { id: 7, name: 'Marriage Leave', payment: 'paid' as const, total_days: 5, require_approval: true, exclude_company_leaves: true, exclude_holidays: true, ...POLICY, min_notice_days: 7, max_days_per_request: 5 },
];
const context = (today: string): DemoContext => ({
  today, types: TYPES, weeklyOffs: [{ weekday: 6, week_of_month: null }, { weekday: 7, week_of_month: null }], holidays: [{ start_date: '2026-12-25', end_date: '2026-12-25', is_recurring: true }],
  people: { employee: 9, manager: 2, hrManager: 7, hrExecutive: 8, reports: [3, 14, 19, 20, 21, 31], others: [4, 5, 6, 12, 13, 16, 18, 15] },
});
const TODAYS = ['2026-12-10', '2026-12-12', '2026-12-13', '2027-03-01'];

describe('demo leave', () => {
  it.each(TODAYS)('covers every status, a half day, a long weekend-spanning leave, an attachment and an automatic approval (today %s)', (today) => {
    const { requests } = buildDemoLeave(context(today));
    expect(new Set(requests.map((request) => request.status))).toEqual(new Set(['requested', 'approved', 'rejected', 'cancelled']));
    expect(requests.some((request) => request.days === 0.5)).toBe(true);
    expect(requests.some((request) => request.days >= 3 && request.start < request.end)).toBe(true);
    expect(requests.some((request) => request.attachment)).toBe(true);
    expect(requests.some((request) => request.decider === 'system' && request.status === 'approved')).toBe(true);
    expect(requests.filter((request) => request.status === 'rejected').every((request) => !!request.reason)).toBe(true);
    expect(requests.filter((request) => request.status === 'requested').every((request) => request.decider === null && request.decidedAt === null)).toBe(true);
  });

  it.each(TODAYS)('no person has two live requests on the same dates, and every date is a working day at the edges (today %s)', (today) => {
    const { requests } = buildDemoLeave(context(today));
    expect(overlappingLeave(requests)).toEqual([]);
    const holidays = context(today).holidays;
    const weeklyOffs = context(today).weeklyOffs;
    for (const request of requests) {
      // Leave never starts or ends on a weekly off or a holiday (the rule the Apply form enforces).
      for (const date of [request.start, request.end]) {
        expect(isWeeklyOff(date, weeklyOffs)).toBe(false);
        expect(holidays.some((holiday) => isHolidayOn(date, holiday))).toBe(false);
      }
      expect(request.end >= request.start).toBe(true);
    }
  });

  it.each(TODAYS)('every role has something to test: own requests in each state, and waiting requests for each approver to decide (today %s)', (today) => {
    const { people } = context(today);
    const { requests } = buildDemoLeave(context(today));
    const of = (employeeId: number) => requests.filter((request) => request.employeeId === employeeId);
    for (const employeeId of [people.employee, people.manager, people.hrManager, people.hrExecutive]) {
      const statuses = new Set(of(employeeId).map((request) => request.status));
      expect(statuses.has('requested')).toBe(true);
      expect(statuses.has('approved')).toBe(true);
      expect(statuses.has('rejected')).toBe(true);
    }
    const waiting = requests.filter((request) => request.status === 'requested');
    expect(waiting.filter((request) => people.reports.includes(request.employeeId) || request.employeeId === people.employee).length).toBeGreaterThanOrEqual(3); // the manager's team
    expect(waiting.filter((request) => request.employeeId === people.hrExecutive).length).toBeGreaterThanOrEqual(1); // for the HR manager
    expect(waiting.filter((request) => request.employeeId === people.hrManager).length).toBeGreaterThanOrEqual(1); // for the Super Admin
    expect(waiting.filter((request) => people.others.includes(request.employeeId)).length).toBeGreaterThanOrEqual(1); // for HR
  });

  it.each(TODAYS)('approved leave runs through the year so the year-by-month charts are not empty (today %s)', (today) => {
    const { requests } = buildDemoLeave(context(today));
    const months = new Set(requests.filter((request) => request.status === 'approved').map((request) => request.start.slice(0, 7)));
    expect(months.size).toBeGreaterThanOrEqual(9);
  });

  it('Compensatory Off and Medical Leave balances exist only for the people the demo uses them for, so HR can assign them to everybody else', () => {
    const { balances } = buildDemoLeave(context('2026-12-10'));
    const extra = balances.filter((balance) => balance.leaveTypeId === 5 || balance.leaveTypeId === 6);
    expect(extra.length).toBeGreaterThan(0);
    expect(extra.length).toBeLessThan(6);
  });

  it.each(TODAYS)('every balance adds up: the ledger chain, used days and what is available (today %s)', (today) => {
    const { requests, balances } = buildDemoLeave(context(today));
    expect(balances.length).toBeGreaterThan(10);
    for (const balance of balances) {
      let available = balance.assigned + balance.carry - balance.used;
      expect(available).toBeGreaterThanOrEqual(0);
      // Replaying the ledger from the start lands on the final figure.
      const startFigure = balance.assigned - balance.ledger.filter((row) => row.reason === 'adjusted').reduce((sum, row) => sum + row.change, 0);
      let running = startFigure;
      for (const row of balance.ledger) { running = Math.round((running + row.change) * 10) / 10; expect(row.after).toBe(running); }
      available = Math.round(available * 10) / 10;
      expect(balance.ledger.length === 0 || balance.ledger.at(-1)!.after === available).toBe(true);
      const spent = requests.filter((request) => request.employeeId === balance.employeeId && request.leaveTypeId === balance.leaveTypeId && request.status === 'approved').reduce((sum, request) => sum + request.days, 0);
      expect(balance.used).toBe(Math.round(spent * 10) / 10);
    }
  });

  it('approved leave of a type with no yearly limit keeps no balance, and cancelled approved leave is refunded', () => {
    const { requests, balances } = buildDemoLeave(context('2026-12-10'));
    expect(balances.some((balance) => balance.leaveTypeId === 4)).toBe(false);
    expect(requests.some((request) => request.leaveTypeId === 4 && request.status === 'approved')).toBe(true);
    const refunded = balances.flatMap((balance) => balance.ledger).filter((row) => row.reason === 'refunded');
    expect(refunded).toHaveLength(1);
    const spentRow = balances.flatMap((balance) => balance.ledger).find((row) => row.reason === 'used' && row.requestIndex === refunded[0]!.requestIndex);
    expect(spentRow!.change).toBe(-refunded[0]!.change);
  });

  it('includes a waiting request that its employee can no longer afford, and carried-forward days with an expiry', () => {
    const { requests, balances } = buildDemoLeave(context('2026-12-10'));
    const casual = balances.find((balance) => balance.employeeId === 20 && balance.leaveTypeId === 3)!;
    const waitingDays = requests.filter((request) => request.employeeId === 20 && request.leaveTypeId === 3 && request.status === 'requested').reduce((sum, request) => sum + request.days, 0);
    expect(waitingDays).toBeGreaterThan(casual.assigned + casual.carry - casual.used);
    expect(balances.some((balance) => balance.carryExpiresOn === '2026-12-15')).toBe(true);
  });

  it.each(TODAYS)('every request obeys the rules of its leave type: half days, notice, longest request, a monthly limit and the certificate (today %s)', (today) => {
    const { weeklyOffs, holidays } = context(today);
    const { requests } = buildDemoLeave(context(today));
    const typeOf = (id: number) => TYPES.find((candidate) => candidate.id === id)!;
    const problems: string[] = [];
    for (const request of requests) {
      const rule = typeOf(request.leaveTypeId);
      const label = `${rule.name} of ${request.employeeId} on ${request.start}`;
      if (!rule.allow_half_day && request.days % 1 !== 0) problems.push(`${label}: half day`);
      if (rule.min_notice_days > 0 && request.start < addDays(request.createdAt, rule.min_notice_days)) problems.push(`${label}: asked too late`);
      if (rule.max_days_per_request !== null && request.days > rule.max_days_per_request) problems.push(`${label}: too long`);
      if ((rule.require_attachment || (rule.attachment_after_days !== null && request.days > rule.attachment_after_days)) && !request.attachment) problems.push(`${label}: no attachment`);
    }
    // A monthly limit counts a person's waiting and approved leave of the type in each calendar month.
    for (const rule of TYPES.filter((candidate) => candidate.max_days_per_month !== null)) {
      const perMonth = new Map<string, number>();
      for (const request of requests.filter((item) => item.leaveTypeId === rule.id && ['requested', 'approved'].includes(item.status))) {
        const counted = (date: string) => (rule.exclude_company_leaves && isWeeklyOff(date, weeklyOffs)) || (rule.exclude_holidays && holidays.some((holiday) => isHolidayOn(date, holiday)));
        for (const [month, days] of countLeaveDaysByMonth({ start: request.start, end: request.end, startBreakdown: request.startPart, endBreakdown: request.endPart }, counted)) {
          const key = `${request.employeeId}|${month}`;
          perMonth.set(key, (perMonth.get(key) ?? 0) + days);
        }
      }
      for (const [key, days] of perMonth) if (days > rule.max_days_per_month!) problems.push(`${rule.name}: ${days} days for ${key}`);
    }
    expect(problems).toEqual([]);
  });

  it('shows the kinds of rule: notice, a one-off type, a certificate someone chose to attach, and no certificate by default', () => {
    const { requests } = buildDemoLeave(context('2026-12-10'));
    const names = new Set(requests.map((request) => TYPES.find((candidate) => candidate.id === request.leaveTypeId)!.name));
    for (const name of ['Marriage Leave', 'Medical Leave', 'Sick Leave', 'Annual Leave']) expect(names.has(name)).toBe(true);
    expect(requests.some((request) => request.leaveTypeId === 2 && request.attachment)).toBe(true);
    // Marriage, Sick, Annual and Casual need no attachment: none of their demo requests is forced to have one.
    expect(requests.filter((request) => request.leaveTypeId === 7).every((request) => !request.attachment)).toBe(true);
  });

  it('gives a balance to people whose request is still waiting, so HR can approve it', () => {
    const { balances } = buildDemoLeave(context('2026-12-10'));
    expect(balances.some((balance) => balance.employeeId === 19 && balance.leaveTypeId === 7)).toBe(true); // a report, Marriage Leave, waiting
  });
});
