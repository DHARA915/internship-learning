import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const repo = vi.hoisted(() => ({ attendanceDayRepository: { autoConfirmClean: vi.fn(async (_cutoff: string) => 4) } }));
vi.mock('../../../../src/repositories/attendance/attendance.day.repository.js', () => repo);
vi.mock('../../../../src/repositories/attendance/attendance.request.repository.js', () => ({ attendanceRequestRepository: {} }));
vi.mock('../../../../src/services/attendance/attendance.correction.js', () => ({ assertSessionFits: vi.fn(), instantsOf: vi.fn(), writeSession: vi.fn() }));

const { attendanceDayService } = await import('../../../../src/services/attendance/attendance.day.service.js');

beforeEach(() => vi.clearAllMocks());

describe('the hourly sweep that confirms clean days still pending', () => {
  it('confirms clean closed days up to and including today, and reports how many', async () => {
    const confirmed = await attendanceDayService.autoConfirm(new Date('2026-12-09T10:00:00Z'));
    expect(repo.attendanceDayRepository.autoConfirmClean).toHaveBeenCalledWith('2026-12-09');
    expect(confirmed).toBe(4);
  });
});
