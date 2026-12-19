import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculatePayslip } from '../../../../src/services/payroll/payroll.payslip.calculator.js';
import { payslipSourceRepository } from '../../../../src/repositories/payroll/payroll.payslipSource.repository.js';
import { leaveAttendanceRepository } from '../../../../src/repositories/leave/leave.attendance.repository.js';
import { leaveAttendanceService } from '../../../../src/services/leave/leave.attendance.service.js';
import { attendanceOvertimeService } from '../../../../src/services/attendance/attendance.overtime.service.js';
import { payrollSettingRepository } from '../../../../src/repositories/payroll/payroll.setting.repository.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';

vi.mock('../../../../src/repositories/payroll/payroll.payslipSource.repository.js', () => ({
  payslipSourceRepository: { contractForMonth: vi.fn(), contractsOf: vi.fn(), joiningDate: vi.fn(), companyOf: vi.fn(), attendanceDays: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.attendance.repository.js', () => ({ leaveAttendanceRepository: { weeklyOffs: vi.fn(), holidaysForAll: vi.fn() } }));
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn() } }));
vi.mock('../../../../src/services/attendance/attendance.overtime.service.js', () => ({ attendanceOvertimeService: { approvedMinutes: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.setting.repository.js', () => ({ payrollSettingRepository: { get: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({ salaryStructureRepository: { lines: vi.fn(), findById: vi.fn() } }));

const source = vi.mocked(payslipSourceRepository);
const leaveRepo = vi.mocked(leaveAttendanceRepository);
const leave = vi.mocked(leaveAttendanceService);

// November 2026: 30 days, Saturdays and Sundays off → 21 working days (Mon 2 Nov is the first).
const MONTH = '2026-11';
const AFTER = '2026-12-05';
const WORKING = ['02', '03', '04', '05', '06', '09', '10', '11', '12', '13', '16', '17', '18', '19', '20', '23', '24', '25', '26', '27', '30'].map((day) => `2026-11-${day}`);
const present = (date: string, validated = true) => ({ date, is_validated: validated, clock_status: 'closed', worked_minutes: 480, minimum_minutes: 480, grace_minutes: 10, approved_overtime_minutes: 0 });
const CONTRACT = {
  id: 9, contract_name: 'Standard', contract_status: 'active', wage_type: 'monthly' as const, hourly_wage: null, contract_start_date: '2024-01-01', contract_end_date: null,
  salary_structure_id: 1, wage: 2100, annual_basic: 25200, deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true,
  deduction_for_one_leave_amount: 0, daily_leave_amount_base: 'basic_pay' as const, daily_leave_amount_divisor: 'working_days' as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  source.contractForMonth.mockResolvedValue({ ...CONTRACT });
  source.companyOf.mockResolvedValue(1);
  source.joiningDate.mockResolvedValue(null);
  source.contractsOf.mockResolvedValue([]);
  source.attendanceDays.mockResolvedValue(WORKING.map((date) => present(date)));
  leaveRepo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null, company_id: null }, { weekday: 7, week_of_month: null, company_id: null }]);
  leaveRepo.holidaysForAll.mockResolvedValue([]);
  leave.daysBetween.mockResolvedValue([]);
  vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map());
  vi.mocked(payrollSettingRepository.get).mockResolvedValue({ overtime_multiplier: 1.5, employer_pf_percent: 12, gratuity_percent: 4.81, updated_at: '' });
  vi.mocked(salaryStructureRepository.lines).mockResolvedValue([]);
  vi.mocked(salaryStructureRepository.findById).mockResolvedValue({ id: 1, name: 'Standard', description: null, pay_type: 'monthly', is_active: true, created_at: '', updated_at: '' });
});

const calc = () => calculatePayslip(5, MONTH, AFTER);
const days = async () => { const result = await calc(); if (!result.ok) throw new Error(result.reason); return result.days; };

describe('calculatePayslip: when it refuses', () => {
  it('a month that is not finished', async () => {
    const result = await calculatePayslip(5, MONTH, '2026-11-20');
    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining('not finished') });
  });
  it('an employee with no contract in the month', async () => {
    source.contractForMonth.mockResolvedValue(undefined);
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('this employee has no contract yet') });
  });
  it('a month outside every contract, naming the contracts and their dates', async () => {
    source.contractForMonth.mockResolvedValue(undefined);
    source.contractsOf.mockResolvedValue([{ contract_name: 'Fixed term', contract_status: 'expired', contract_start_date: '2026-12-09', contract_end_date: '2027-02-12' }]);
    expect(await calc()).toMatchObject({ ok: false, reason: 'No contract for 2026-11: "Fixed term" runs 2026-12-09 to 2027-02-12. Add or extend a contract that covers 2026-11 in Payroll → Contracts.' });
  });
  it('a month covered only by a Draft contract says to make it Active', async () => {
    source.contractForMonth.mockResolvedValue(undefined);
    source.contractsOf.mockResolvedValue([{ contract_name: 'Renewal', contract_status: 'draft', contract_start_date: '2026-11-01', contract_end_date: null }]);
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('is draft. Make it Active') });
  });
  it('a month before the employee joined', async () => {
    source.contractForMonth.mockResolvedValue(undefined);
    source.joiningDate.mockResolvedValue('2026-12-09');
    expect(await calc()).toMatchObject({ ok: false, reason: 'The employee joined on 2026-12-09, after 2026-11, so there is no contract for this month.' });
  });
  it('days whose attendance is not confirmed, saying how many', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => present(date, index > 1)));
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('2 attendance days are not confirmed') });
  });

  it('an unpayable month still says how its days went: the unconfirmed days are neither present nor paid', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => present(date, index > 1)));
    const result = await calc();
    expect(result).toMatchObject({ ok: false, summary: { working: 21, present: 19, absent: 0, paid_leave: 0, unpaid_leave: 0, week_off: 9, holiday: 0, paid: 28, overtime_minutes: 0 } });
  });
});

describe('calculatePayslip: someone who joined mid-month', () => {
  it('is paid only from the day they joined: the days before are days not employed', async () => {
    source.joiningDate.mockResolvedValue('2026-11-16');
    source.attendanceDays.mockResolvedValue(WORKING.filter((date) => date >= '2026-11-16').map((date) => present(date)));
    const result = await calc();
    expect(result).toMatchObject({ ok: true, days: { not_employed: 10, absent: 0, loss_of_pay: 0 } });
    if (result.ok) expect(result.amounts.loss_of_pay).toBe(1000);
  });
  it('a joining date before the contract starts changes nothing', async () => {
    source.joiningDate.mockResolvedValue('2020-01-01');
    expect(await days()).toMatchObject({ not_employed: 0, loss_of_pay: 0 });
  });
});

describe('calculatePayslip: the days', () => {
  it('a full month with every day present has no loss of pay and pays the full basic', async () => {
    const result = await calc();
    expect(result).toMatchObject({ ok: true, days: { calendar: 30, working: 21, loss_of_pay: 0, paid: 30 } });
    if (result.ok) expect(result.amounts.net).toBe(2100);
  });

  it('a working day with no attendance and no leave is absent', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.slice(2).map((date) => present(date)));
    expect(await days()).toMatchObject({ absent: 2, loss_of_pay: 2 });
  });

  it('a Half Day credit costs half a day, an Absent credit a whole one', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => (index === 0 ? { ...present(date), worked_minutes: 250 } : index === 1 ? { ...present(date), worked_minutes: 60 } : present(date))));
    expect(await days()).toMatchObject({ absent: 1.5 });
  });

  it('a day on a shift with no minimum counts as present', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.map((date) => ({ ...present(date), minimum_minutes: 0, worked_minutes: 0 })));
    expect(await days()).toMatchObject({ absent: 0 });
  });

  it('unpaid leave takes a day (half a day for a half day); paid leave takes nothing', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.slice(3).map((date) => present(date)));
    leave.daysBetween.mockResolvedValue([
      { date: WORKING[0]!, payment: 'unpaid', part: 'full' }, { date: WORKING[1]!, payment: 'paid', part: 'full' }, { date: WORKING[2]!, payment: 'unpaid', part: 'first_half' },
    ] as never);
    // Day 3 has only a half-day leave and no attendance: the other half is absent too.
    expect(await days()).toMatchObject({ unpaid_leave: 1.5, absent: 0.5, loss_of_pay: 2 });
  });

  it('days before the contract starts or after it ends are not employed', async () => {
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, contract_start_date: '2026-11-16', contract_end_date: '2026-11-25' });
    source.attendanceDays.mockResolvedValue([]);
    const result = await days();
    // Before the 16th: 10 working days; after the 25th: 3 (26, 27, 30). The 8 working days inside the contract have no attendance.
    expect(result).toMatchObject({ not_employed: 13, absent: 8, loss_of_pay: 8 });
  });

  it('a holiday is not a working day', async () => {
    leaveRepo.holidaysForAll.mockResolvedValue([{ name: 'Founders Day', start_date: '2026-11-11', end_date: '2026-11-11', is_recurring: false, company_id: null }]);
    expect(await days()).toMatchObject({ working: 20, loss_of_pay: 0 });
  });

  it('uses approved overtime, the structure and the company multiplier', async () => {
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 120]]));
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => (index === 0 ? { ...present(date), worked_minutes: 600, approved_overtime_minutes: 120 } : present(date))));
    vi.mocked(salaryStructureRepository.lines).mockResolvedValue([{ structure_id: 1, component_id: 1, name: 'Bonus', kind: 'allowance', calc_type: 'fixed', value: 100, component_active: true }]);
    const result = await calc();
    // yearly basic 25,200 → monthly basic 2,100, Bonus 100; hourly rate 2100 ÷ 21 ÷ 8 = 12.5; 2 h × 12.5 × 1.5 = 37.5
    if (!result.ok) throw new Error(result.reason);
    expect(result.amounts).toMatchObject({ basic: 2100, overtime: 37.5, allowances: 100, gross: 2237.5, net: 2237.5 });
  });
});

describe('calculatePayslip: the shift is the employee\'s, read from each day', () => {
  it('overtime is paid at the rate of the shift it was worked on: 2 h on an 8 h day and 2 h on a 6 h day', async () => {
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 240]]));
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => {
      if (index === 0) return { ...present(date), worked_minutes: 600, approved_overtime_minutes: 120 };
      if (index === 1) return { ...present(date), minimum_minutes: 360, worked_minutes: 480, approved_overtime_minutes: 120 };
      return present(date);
    }));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    // basic 2,100 ÷ 21 working days = 100 a day: 100 ÷ 8 = 12.5 an hour, 100 ÷ 6 = 16.67 an hour; (2 × 12.5 + 2 × 16.6667) × 1.5 = 87.5
    expect(result.amounts.overtime).toBe(87.5);
  });

  it('a contract has no shift: the same month on one shift gives the same overtime as before', async () => {
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 300]]));
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => (index < 2 ? { ...present(date), worked_minutes: 630, approved_overtime_minutes: 150 } : present(date))));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.amounts.overtime).toBe(93.75); // 5 h × 12.5 × 1.5
  });

  it('an hourly contract\'s paid leave is the shift of the month (the longest day shift), 8 h when no day has one', async () => {
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, wage_type: 'hourly' as const, wage: 25, hourly_wage: 25, annual_basic: null, salary_structure_id: null, deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false });
    source.attendanceDays.mockResolvedValue(WORKING.slice(1).map((date) => ({ ...present(date), minimum_minutes: 360, worked_minutes: 360 })));
    leave.daysBetween.mockResolvedValue([{ date: WORKING[0]!, payment: 'paid', part: 'full' }] as never);
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.days.paid_leave_minutes).toBe(360);
  });
});

describe('calculatePayslip: pay counted from the basic', () => {
  it('is refused, saying what to change, when a monthly contract has no annual basic or structure', async () => {
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, annual_basic: null });
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('no annual basic salary or salary structure') });
  });
  it('takes the monthly basic from the yearly one (25,200 ÷ 12 = 2,100) and adds the allowances of the structure', async () => {
    vi.mocked(salaryStructureRepository.lines).mockResolvedValue([{ structure_id: 1, component_id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, component_active: true }]);
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.amounts).toMatchObject({ basic: 2100, allowances: 840, gross: 2940, net: 2940 });
  });
  it('takes loss of pay from the gross when the contract says so', async () => {
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, daily_leave_amount_base: 'gross_pay' });
    source.attendanceDays.mockResolvedValue(WORKING.slice(1).map((date) => present(date)));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.amounts.loss_of_pay).toBe(100); // 2,100 ÷ 21 working days × 1 absent day
  });
});

describe('calculatePayslip: an hourly contract', () => {
  const HOURLY = { ...CONTRACT, wage_type: 'hourly' as const, wage: 25, hourly_wage: 25, annual_basic: null, salary_structure_id: null, deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false };

  it('pays the hours worked (capped at the shift) and paid leave, and shows the hours lost', async () => {
    source.contractForMonth.mockResolvedValue(HOURLY);
    // 17 full days, one day of 6 h, then a paid-leave day, an unpaid-leave day and an absent day.
    source.attendanceDays.mockResolvedValue(WORKING.slice(0, 18).map((date, index) => (index === 17 ? { ...present(date), worked_minutes: 360 } : present(date))));
    leave.daysBetween.mockResolvedValue([{ date: WORKING[18]!, payment: 'paid', part: 'full' }, { date: WORKING[19]!, payment: 'unpaid', part: 'full' }] as never);
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 120]]));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.wage_type).toBe('hourly');
    expect(result.days).toMatchObject({ worked_minutes: 8520, paid_leave_minutes: 480, expected_minutes: 10080, lost_minutes: 1080, short_minutes: 120, unpaid_leave: 1, absent: 1, overtime_minutes: 120 });
    // 142 h × 25 + 8 h paid leave × 25 = 3,750; overtime 2 h × 25 × 1.5 = 75; no loss-of-pay line.
    expect(result.amounts).toMatchObject({ basic: 3750, overtime: 75, gross: 3825, loss_of_pay: 0, net: 3825 });
  });

  it('time beyond the shift minimum is overtime, not regular hours', async () => {
    source.contractForMonth.mockResolvedValue(HOURLY);
    source.attendanceDays.mockResolvedValue(WORKING.map((date) => ({ ...present(date), worked_minutes: 600 })));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.days).toMatchObject({ worked_minutes: 21 * 480, lost_minutes: 0 });
  });

  it('a shift with no minimum does not pay the approved overtime twice (hours worked exclude it)', async () => {
    source.contractForMonth.mockResolvedValue(HOURLY);
    source.attendanceDays.mockResolvedValue(WORKING.map((date) => ({ ...present(date), minimum_minutes: 0, worked_minutes: 570, approved_overtime_minutes: 90 })));
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 21 * 90]]));
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.days.worked_minutes).toBe(21 * 480);
  });

  it('is skipped, with the reason, while attendance days are not confirmed', async () => {
    source.contractForMonth.mockResolvedValue(HOURLY);
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => present(date, index > 0)));
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('1 attendance day is not confirmed') });
  });

  it('a month with no attendance days at all expects 8 h a day', async () => {
    source.contractForMonth.mockResolvedValue(HOURLY);
    source.attendanceDays.mockResolvedValue([]);
    const result = await calc();
    if (!result.ok) throw new Error(result.reason);
    expect(result.days).toMatchObject({ expected_minutes: 21 * 480, lost_minutes: 21 * 480, worked_minutes: 0 });
  });
});

/** Weekdays (Monday-Friday) of a month, as ISO dates: the working days when Saturday and Sunday are the weekly offs. */
const weekdaysOf = (month: string) => {
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return Array.from({ length: last }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`).filter((date) => ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()));
};

describe('calculatePayslip: a contract from the 9th of December to the 12th of February (joined 9 December)', () => {
  const CONTRACT_FROM = '2026-12-09';
  const CONTRACT_TO = '2027-02-12';
  const TODAY = '2027-04-01';
  const FIXED_TERM = { ...CONTRACT, contract_name: 'Fixed term', contract_status: 'expired', contract_start_date: CONTRACT_FROM, contract_end_date: CONTRACT_TO };
  beforeEach(() => {
    source.joiningDate.mockResolvedValue(CONTRACT_FROM);
    // Like the database: the contract is found for any month it touches.
    source.contractForMonth.mockImplementation(async (_employee, from, to) => (CONTRACT_FROM <= to && CONTRACT_TO >= from ? { ...FIXED_TERM } : undefined));
    source.contractsOf.mockResolvedValue([{ contract_name: 'Fixed term', contract_status: 'expired', contract_start_date: CONTRACT_FROM, contract_end_date: CONTRACT_TO }]);
    source.attendanceDays.mockImplementation(async (_employee, from, to) => weekdaysOf(from.slice(0, 7)).filter((date) => date >= from && date <= to && date >= CONTRACT_FROM && date <= CONTRACT_TO).map((date) => present(date)));
  });
  const payslip = async (month: string) => { const result = await calculatePayslip(5, month, TODAY); if (!result.ok) throw new Error(result.reason); return result; };

  it('December: paid from the 9th. The 6 working days of 1-8 December are not employed: 2,100 ÷ 23 × 6 = 547.83 off', async () => {
    const result = await payslip('2026-12');
    expect(result.days).toMatchObject({ calendar: 31, working: 23, not_employed: 6, absent: 0, loss_of_pay: 0 });
    expect(result.amounts).toMatchObject({ loss_of_pay: 547.83, net: 1552.17 });
  });

  it('December: the days of the month the employee was here add up (present + absent + leave = working days; week offs and holidays only from the 9th)', async () => {
    leaveRepo.holidaysForAll.mockResolvedValue([{ name: 'Christmas', start_date: '2026-12-25', end_date: '2026-12-25', is_recurring: false, company_id: null }]);
    leave.daysBetween.mockResolvedValue([
      { date: '2026-12-10', payment: 'paid', part: 'full' }, { date: '2026-12-11', payment: 'unpaid', part: 'full' },
    ] as never);
    // Present on the weekdays from the 9th except the two leave days and Christmas; the 14th has no attendance (absent).
    source.attendanceDays.mockImplementation(async () => weekdaysOf('2026-12').filter((date) => date >= CONTRACT_FROM && !['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-25'].includes(date)).map((date) => present(date)));
    const result = await payslip('2026-12');
    // Weekdays 9-31 December: 17, less Christmas = 16 working days inside the contract.
    expect(result.days).toMatchObject({ employed_working: 16, paid_leave: 1, unpaid_leave: 1, absent: 1, present: 13, week_off: 6, holiday: 1 });
    expect(result.days.present + result.days.absent + result.days.paid_leave + result.days.unpaid_leave).toBe(result.days.employed_working);
    // Paid days are the calendar days inside the contract (9-31 December = 23) less the 2 days lost, not the whole month.
    expect(result.amounts.paid_days).toBe(21);
  });

  it('January: the whole month is inside the contract, so it is paid in full', async () => {
    const result = await payslip('2027-01');
    expect(result.days).toMatchObject({ working: 21, not_employed: 0, loss_of_pay: 0 });
    expect(result.amounts).toMatchObject({ loss_of_pay: 0, net: 2100 });
  });

  it('February: paid until the 12th. The 10 working days of 15-26 February are not employed: 2,100 ÷ 20 × 10 = 1,050 off', async () => {
    const result = await payslip('2027-02');
    expect(result.days).toMatchObject({ working: 20, not_employed: 10, absent: 0 });
    expect(result.amounts).toMatchObject({ loss_of_pay: 1050, net: 1050 });
  });

  it('the three payslips add up to the days inside the contract: 2,100 × (17/23 + 1 + 10/20)', async () => {
    const total = (await payslip('2026-12')).amounts.net + (await payslip('2027-01')).amounts.net + (await payslip('2027-02')).amounts.net;
    expect(Math.round(total * 100) / 100).toBe(4702.17);
  });

  it('November (before the joining date) and March (after the contract) are refused with a message', async () => {
    expect(await calculatePayslip(5, '2026-11', TODAY)).toMatchObject({ ok: false, reason: expect.stringContaining('joined on 2026-12-09') });
    expect(await calculatePayslip(5, '2027-03', TODAY)).toMatchObject({ ok: false, reason: expect.stringContaining('"Fixed term" runs 2026-12-09 to 2027-02-12') });
  });

  it('a contract that does not deduct leave still does not pay the days before it started', async () => {
    source.contractForMonth.mockImplementation(async () => ({ ...FIXED_TERM, deduct_leave_from_basic_pay: false }));
    expect((await payslip('2026-12')).amounts.loss_of_pay).toBe(547.83);
  });
});
