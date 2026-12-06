import { describe, expect, it } from 'vitest';
import { statusBadge } from './shiftRequest.status';
import type { ShiftRequest } from '../types/shiftRequest.types';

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
