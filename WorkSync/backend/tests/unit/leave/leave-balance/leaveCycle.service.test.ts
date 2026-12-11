import { beforeEach, describe, expect, it, vi } from 'vitest';
import { leaveCycleRepository } from '../../../../src/repositories/leave/leave.cycle.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { leaveCycleService, nextCycle } from '../../../../src/services/leave/leave.cycle.service.js';

vi.mock('../../../../src/repositories/leave/leave.cycle.repository.js', () => ({
  leaveCycleRepository: {
    transaction: vi.fn(), resettingTypes: vi.fn(), dueForReset: vi.fn(), lock: vi.fn(), approvedDaysFrom: vi.fn(), writeCycle: vi.fn(), addLedger: vi.fn(),
    expiring: vi.fn(), lockExpiring: vi.fn(), writeExpiry: vi.fn(),
  },
}));
const repo = vi.mocked(leaveCycleRepository);

const TYPE = { id: 1, name: 'Annual Leave', total_days: 20, reset_period: 'yearly' as const, reset_month: null, reset_day: null, carryforward: 'carry' as const, carryforward_max: 5, carryforward_expire_months: null };
const BALANCE = { id: 7, employee_id: 9, assigned_days: 20, carryforward_days: 0, used_days: 12, cycle_start: '2026-01-01' };

describe('nextCycle', () => {
  it('resets to the yearly limit and carries what is left, up to the limit', () => {
    const result = nextCycle(BALANCE, TYPE, '2027-01-01', 0);
    expect(result).toMatchObject({ assigned_days: 20, carryforward_days: 5, used_days: 0, carryforward_expires_on: null });
    expect(result.ledger.map((row) => [row.reason, row.change_days, row.balance_after])).toEqual([['reset', -8, 0], ['reset', 20, 20], ['carryforward', 5, 25]]);
  });
  it('carries less when less is left', () => {
    expect(nextCycle({ ...BALANCE, used_days: 18 }, TYPE, '2027-01-01', 0).carryforward_days).toBe(2);
  });
  it('carries nothing for a type that does not carry forward', () => {
    expect(nextCycle(BALANCE, { ...TYPE, carryforward: 'none' }, '2027-01-01', 0).carryforward_days).toBe(0);
  });
  it('gives the carried days an expiry date when the type has one', () => {
    expect(nextCycle(BALANCE, { ...TYPE, carryforward: 'carry_expire', carryforward_expire_months: 3 }, '2027-01-01', 0).carryforward_expires_on).toBe('2027-04-01');
  });
  it('leave already approved inside the new cycle counts against the new cycle, not the carry-over', () => {
    const result = nextCycle({ ...BALANCE, used_days: 14 }, TYPE, '2027-01-01', 2);
    expect(result).toMatchObject({ carryforward_days: 5, used_days: 2 });
    expect(result.ledger.at(-1)).toMatchObject({ reason: 'used', change_days: -2, balance_after: 23 });
  });
});

describe('leaveCycleService.run', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.transaction.mockImplementation(async (work) => work({} as never));
    repo.expiring.mockResolvedValue([]);
    repo.resettingTypes.mockResolvedValue([TYPE]);
    repo.dueForReset.mockResolvedValue([7]);
    repo.lock.mockResolvedValue(BALANCE);
    repo.approvedDaysFrom.mockResolvedValue(0);
  });

  it('starts a new cycle for every balance whose cycle began before the latest reset date', async () => {
    const result = await leaveCycleService.run(new Date('2027-01-02T10:00:00Z'));
    expect(result).toEqual({ reset: 1, expired: 0 });
    expect(repo.dueForReset).toHaveBeenCalledWith(1, '2027-01-01');
    expect(repo.writeCycle).toHaveBeenCalledWith(7, expect.objectContaining({ assigned_days: 20, carryforward_days: 5, used_days: 0, cycle_start: '2027-01-01' }), expect.anything());
    expect(repo.addLedger).toHaveBeenCalledOnce();
  });

  it('tells open leave screens to reload when it changed a balance, and stays quiet when nothing was due', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    await leaveCycleService.run(new Date('2027-01-02T10:00:00Z'));
    expect(publish).toHaveBeenCalledWith('attendance');
    publish.mockClear();
    repo.lock.mockResolvedValue({ ...BALANCE, cycle_start: '2027-01-01' });
    await leaveCycleService.run(new Date('2027-01-02T10:00:00Z'));
    expect(publish).not.toHaveBeenCalled();
  });

  it('does nothing when another run already started the cycle', async () => {
    repo.lock.mockResolvedValue({ ...BALANCE, cycle_start: '2027-01-01' });
    expect(await leaveCycleService.run(new Date('2027-01-02T10:00:00Z'))).toEqual({ reset: 0, expired: 0 });
    expect(repo.writeCycle).not.toHaveBeenCalled();
  });

  it('one balance failing does not stop the others', async () => {
    repo.dueForReset.mockResolvedValue([7, 8]);
    repo.lock.mockRejectedValueOnce(new Error('deadlock')).mockResolvedValueOnce({ ...BALANCE, id: 8 });
    expect((await leaveCycleService.run(new Date('2027-01-02T10:00:00Z'))).reset).toBe(1);
  });

  it('takes off unused carried-forward days that reached their expiry', async () => {
    repo.resettingTypes.mockResolvedValue([]);
    repo.expiring.mockResolvedValue([7]);
    repo.lockExpiring.mockResolvedValue({ id: 7, carryforward_days: 5, used_days: 2 });
    repo.writeExpiry.mockResolvedValue(20);
    expect(await leaveCycleService.run(new Date('2027-04-02T10:00:00Z'))).toEqual({ reset: 0, expired: 1 });
    expect(repo.writeExpiry).toHaveBeenCalledWith(7, 2, expect.anything());
    expect(repo.addLedger).toHaveBeenCalledWith([expect.objectContaining({ change_days: -3, reason: 'adjusted', balance_after: 20 })], expect.anything());
  });
});
