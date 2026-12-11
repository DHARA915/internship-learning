import { describe, expect, it } from 'vitest';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { statusLook } from '@/modules/attendance/submodules/requests/constants/request.columns';

describe('attendance state colours', () => {
  it('every state has its own badge colour, so no two states can be mistaken for each other', () => {
    const tones = Object.values(STATE_TONE);
    expect(new Set(tones).size).toBe(tones.length);
    const dots = Object.values(STATE_LOOK).map((look) => look.dot);
    expect(new Set(dots).size).toBe(dots.length);
  });

  it('Pending is amber, Request waiting purple, Confirmed green, Working teal, overtime blue', () => {
    expect(STATE_TONE.pending).toBe('warning');
    expect(STATE_TONE.waiting).toBe('purple');
    expect(STATE_TONE.confirmed).toBe('success');
    expect(STATE_TONE.working).toBe('teal');
    expect(STATE_TONE.overtime).toBe('info');
    expect(STATE_TONE.leave).toBe('indigo');
  });

  it('a request: waiting is amber "Pending", approved green, rejected red; an approved OVERTIME request is blue', () => {
    expect(statusLook('requested', 'attendance')).toEqual({ label: 'Pending', state: 'pending' });
    expect(statusLook('approved', 'confirmation')).toEqual({ label: 'Approved', state: 'confirmed' });
    expect(statusLook('approved', 'overtime')).toEqual({ label: 'Approved', state: 'overtime' });
    expect(statusLook('approved', 'overtime' as const).state).toBe('overtime');
    expect(statusLook('rejected', 'overtime')).toEqual({ label: 'Rejected', state: 'rejected' });
  });
});
