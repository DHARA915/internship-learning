import { describe, expect, it } from 'vitest';
import { statusBadge } from '@/modules/employee/submodules/requests/constants/shiftRequest.status';
import type { ShiftRequest } from '@/modules/employee/submodules/requests/types/shiftRequest.types';

const partner = { id: 9 } as ShiftRequest['reallocate'];
const swap = (status: ShiftRequest['status'], partner_response: ShiftRequest['partner_response']) => statusBadge({ status, reallocate: partner, partner_response }).label;
const plain = (status: ShiftRequest['status']) => statusBadge({ status, reallocate: null, partner_response: null }).label;

describe('statusBadge', () => {
  it('follows a swap: Pending → Accepted → Approved / Rejected, or Declined', () => {
    expect(swap('requested', 'pending')).toBe('Pending');
    expect(swap('requested', 'available')).toBe('Accepted');
    expect(swap('approved', 'available')).toBe('Approved');
    expect(swap('canceled', 'available')).toBe('Rejected');
    expect(swap('canceled', 'not_available')).toBe('Declined');
  });

  it("keeps Horilla's labels for a plain shift request", () => {
    expect(plain('requested')).toBe('Requested');
    expect(plain('approved')).toBe('Approved');
    expect(plain('canceled')).toBe('Canceled');
  });
});

describe('statusBadge tones', () => {
  it('uses the shared Badge tones: Pending/Requested warning, Approved success, Rejected danger', () => {
    expect(statusBadge({ status: 'requested', reallocate: null, partner_response: null }).tone).toBe('warning');
    expect(statusBadge({ status: 'requested', reallocate: partner, partner_response: 'pending' }).tone).toBe('warning');
    expect(statusBadge({ status: 'approved', reallocate: null, partner_response: null }).tone).toBe('success');
    expect(statusBadge({ status: 'canceled', reallocate: partner, partner_response: 'available' }).tone).toBe('danger');
  });

  it('shows Expired (neutral) for a request closed by the hourly job, swap or not', () => {
    expect(statusBadge({ status: 'canceled', expired: true, reallocate: null, partner_response: null })).toMatchObject({ label: 'Expired', tone: 'neutral' });
    expect(statusBadge({ status: 'canceled', expired: true, reallocate: partner, partner_response: 'pending' }).label).toBe('Expired');
  });
});
