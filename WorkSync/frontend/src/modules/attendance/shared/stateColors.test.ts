import { describe, expect, it } from 'vitest';
import { STATE_LOOK } from '@/components/common/stateColors';
import { statusLook } from '../submodules/requests/constants/request.columns';

describe('attendance state colours', () => {
  it('every state has its own badge colour, so no two states can be mistaken for each other', () => {
    const badges = Object.values(STATE_LOOK).map((look) => look.badge);
    expect(new Set(badges).size).toBe(badges.length);
    const dots = Object.values(STATE_LOOK).map((look) => look.dot);
    expect(new Set(dots).size).toBe(dots.length);
  });

  it('Pending is amber, Request waiting purple, Confirmed green, Working teal, overtime blue', () => {
    expect(STATE_LOOK.pending.badge).toContain('warning');
    expect(STATE_LOOK.waiting.badge).toContain('purple');
    expect(STATE_LOOK.confirmed.badge).toContain('success');
    expect(STATE_LOOK.working.badge).toContain('teal');
    expect(STATE_LOOK.overtime.badge).toContain('blue');
  });

  it('a request: waiting is amber "Pending", approved green, rejected red; an approved OVERTIME request is blue', () => {
    expect(statusLook('requested', 'attendance')).toEqual({ label: 'Pending', state: 'pending' });
    expect(statusLook('approved', 'confirmation')).toEqual({ label: 'Approved', state: 'confirmed' });
    expect(statusLook('approved', 'overtime')).toEqual({ label: 'Approved', state: 'overtime' });
    expect(statusLook('approved', 'overtime' as const).state).toBe('overtime');
    expect(statusLook('rejected', 'overtime')).toEqual({ label: 'Rejected', state: 'rejected' });
  });
});
