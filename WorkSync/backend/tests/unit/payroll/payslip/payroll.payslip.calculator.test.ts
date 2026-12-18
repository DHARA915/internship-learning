import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculatePayslip } from '../../../../src/services/payroll/payroll.payslip.calculator.js';
import { payslipSourceRepository } from '../../../../src/repositories/payroll/payroll.payslipSource.repository.js';
import { leaveAttendanceRepository } from '../../../../src/repositories/leave/leave.attendance.repository.js';
import { leaveAttendanceService } from '../../../../src/services/leave/leave.attendance.service.js';
import { attendanceOvertimeService } from '../../../../src/services/attendance/attendance.overtime.service.js';
import { payrollSettingRepository } from '../../../../src/repositories/payroll/payroll.setting.repository.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';

vi.mock('../../../../src/repositories/payroll/payroll.payslipSource.repository.js', () => ({
  payslipSourceRepository: { contractForMonth: vi.fn(), companyOf: vi.fn(), attendanceDays: vi.fn(), shiftMinimumMinutes: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.attendance.repository.js', () => ({ leaveAttendanceRepository: { weeklyOffs: vi.fn(), holidaysForAll: vi.fn() } }));
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn() } }));
vi.mock('../../../../src/services/attendance/attendance.overtime.service.js', () => ({ attendanceOvertimeService: { approvedMinutes: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.setting.repository.js', () => ({ payrollSettingRepository: { get: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({ salaryStructureRepository: { lines: vi.fn() } }));

const source = vi.mocked(payslipSourceRepository);
const leaveRepo = vi.mocked(leaveAttendanceRepository);
const leave = vi.mocked(leaveAttendanceService);

// November 2026: 30 days, Saturdays and Sundays off → 21 working days (Mon 2 Nov is the first).
const MONTH = '2026-11';
const AFTER = '2026-12-05';
const WORKING = ['02', '03', '04', '05', '06', '09', '10', '11', '12', '13', '16', '17', '18', '19', '20', '23', '24', '25', '26', '27', '30'].map((day) => `2026-11-${day}`);
const present = (date: string, validated = true) => ({ date, is_validated: validated, clock_status: 'closed', worked_minutes: 480, minimum_minutes: 480, grace_minutes: 10 });
const CONTRACT = {
  id: 9, contract_name: 'Standard', contract_status: 'active', wage_type: 'monthly', pay_frequency: 'monthly', contract_start_date: '2024-01-01', contract_end_date: null,
  shift_id: 3, salary_structure_id: null, wage: 2100, monthly_ctc: null, deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true,
  deduction_for_one_leave_amount: 0, daily_leave_amount_base: 'basic_pay' as const, daily_leave_amount_divisor: 'working_days' as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  source.contractForMonth.mockResolvedValue({ ...CONTRACT });
  source.companyOf.mockResolvedValue(1);
  source.attendanceDays.mockResolvedValue(WORKING.map((date) => present(date)));
  source.shiftMinimumMinutes.mockResolvedValue(480);
  leaveRepo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null, company_id: null }, { weekday: 7, week_of_month: null, company_id: null }]);
  leaveRepo.holidaysForAll.mockResolvedValue([]);
  leave.daysBetween.mockResolvedValue([]);
  vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map());
  vi.mocked(payrollSettingRepository.get).mockResolvedValue({ overtime_multiplier: 1.5, updated_at: '' });
  vi.mocked(salaryStructureRepository.lines).mockResolvedValue([]);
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
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('No active, expired or terminated contract') });
  });
  it('a contract that is not monthly', async () => {
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, wage_type: 'hourly' });
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('not a monthly contract') });
  });
  it('days whose attendance is not confirmed, saying how many', async () => {
    source.attendanceDays.mockResolvedValue(WORKING.map((date, index) => present(date, index > 1)));
    expect(await calc()).toMatchObject({ ok: false, reason: expect.stringContaining('2 attendance days are not confirmed') });
  });
});

describe('calculatePayslip: the days', () => {
  it('a full month with every day present has no loss of pay and pays the full wage', async () => {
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
    expect(result).toMatchObject({ not_employed: 13, absent: 8, loss_of_pay: 21 });
  });

  it('a holiday is not a working day', async () => {
    leaveRepo.holidaysForAll.mockResolvedValue([{ name: 'Founders Day', start_date: '2026-11-11', end_date: '2026-11-11', is_recurring: false, company_id: null }]);
    expect(await days()).toMatchObject({ working: 20, loss_of_pay: 0 });
  });

  it('uses approved overtime, the structure and the company multiplier', async () => {
    vi.mocked(attendanceOvertimeService.approvedMinutes).mockResolvedValue(new Map([[5, 120]]));
    vi.mocked(salaryStructureRepository.lines).mockResolvedValue([{ structure_id: 1, component_id: 1, name: 'Bonus', kind: 'allowance', calc_type: 'fixed', value: 100, component_active: true }]);
    source.contractForMonth.mockResolvedValue({ ...CONTRACT, salary_structure_id: 1 });
    const result = await calc();
    // hourly rate 2100 ÷ 21 ÷ 8 = 12.5; 2 h × 12.5 × 1.5 = 37.5
    if (!result.ok) throw new Error(result.reason);
    expect(result.amounts).toMatchObject({ overtime: 37.5, allowances: 100, gross: 2237.5, net: 2237.5 });
  });
});
