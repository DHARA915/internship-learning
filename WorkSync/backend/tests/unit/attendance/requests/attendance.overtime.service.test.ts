import { describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({ approvedOvertime: vi.fn() }));
vi.mock('../../../../src/repositories/attendance/attendance.day.repository.js', () => ({ attendanceDayRepository: repo }));

const { attendanceOvertimeService } = await import('../../../../src/services/attendance/attendance.overtime.service.js');

describe('approved overtime for other modules', () => {
  it('returns minutes per employee for the period, asking the repository for Confirmed, approved days only', async () => {
    repo.approvedOvertime.mockResolvedValue([{ employee_id: 3, minutes: 150 }, { employee_id: 9, minutes: 30 }]);
    const totals = await attendanceOvertimeService.approvedMinutes('2026-12-01', '2026-12-31', [3, 9, 12]);
    expect(repo.approvedOvertime).toHaveBeenCalledWith('2026-12-01', '2026-12-31', [3, 9, 12]);
    expect(totals.get(3)).toBe(150);
    expect(totals.get(9)).toBe(30);
    expect(totals.get(12)).toBeUndefined(); // nothing approved: the employee is simply not in the result
  });
});
