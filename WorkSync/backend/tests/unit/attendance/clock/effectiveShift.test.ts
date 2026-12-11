import { describe, expect, it } from 'vitest';
import { pickShift, type RotationInput, type ShiftRequestInput } from '../../../../src/utils/effectiveShift.js';

const EMPLOYEE = 7;
const request = (patch: Partial<ShiftRequestInput> = {}): ShiftRequestInput => ({
  employee_id: EMPLOYEE, reallocate_to: null, shift_id: 2, previous_shift_id: 1, requested_date: '2026-12-10', requested_till: '2026-12-12', is_permanent: false, ...patch,
});
// Rotates 1 → 2 → 3, switching every 7 days from 4 December.
const rotation = (patch: Partial<RotationInput> = {}): RotationInput => ({
  start_date: '2026-12-04', based_on: 'after', rotate_after_days: 7, rotate_every: null, archived_on: null, steps: [1, 2, 3], ...patch,
});
const base = { employeeId: EMPLOYEE, regularShiftId: 9, requests: [], rotations: [] };

describe('pickShift', () => {
  it('falls back to the employee’s own shift', () => {
    expect(pickShift({ ...base, date: '2026-12-09' })).toEqual({ shiftId: 9, source: 'regular', overridden: false });
    expect(pickShift({ ...base, regularShiftId: null, date: '2026-12-09' })).toEqual({ shiftId: null, source: 'regular', overridden: false });
  });

  it('a roster entry wins over everything, and null means a day off', () => {
    const input = { ...base, date: '2026-12-10', requests: [request()], rotations: [rotation()] };
    expect(pickShift({ ...input, override: { shift_id: 5 } })).toEqual({ shiftId: 5, source: 'roster', overridden: true });
    expect(pickShift({ ...input, override: { shift_id: null } })).toEqual({ shiftId: null, source: 'roster', overridden: true });
  });

  it('an approved request applies inside its dates only, and a permanent one forever', () => {
    expect(pickShift({ ...base, date: '2026-12-09', requests: [request()] }).source).toBe('regular');
    expect(pickShift({ ...base, date: '2026-12-10', requests: [request()] })).toEqual({ shiftId: 2, source: 'request', overridden: false });
    expect(pickShift({ ...base, date: '2026-12-12', requests: [request()] }).shiftId).toBe(2);
    expect(pickShift({ ...base, date: '2026-12-13', requests: [request()] }).source).toBe('regular');
    expect(pickShift({ ...base, date: '2027-03-01', requests: [request({ is_permanent: true, requested_till: null })] }).shiftId).toBe(2);
  });

  it('the swap partner gets the shift the requester left', () => {
    const swap = request({ employee_id: 3, reallocate_to: EMPLOYEE, shift_id: 2, previous_shift_id: 1 });
    expect(pickShift({ ...base, date: '2026-12-11', requests: [swap] })).toEqual({ shiftId: 1, source: 'request', overridden: false });
  });

  it('a request wins over the rotation', () => {
    expect(pickShift({ ...base, date: '2026-12-10', requests: [request()], rotations: [rotation()] }).source).toBe('request');
  });

  it('follows the rotation from its start date, step by step', () => {
    expect(pickShift({ ...base, date: '2026-12-03', rotations: [rotation()] }).source).toBe('regular'); // before the start
    expect(pickShift({ ...base, date: '2026-12-04', rotations: [rotation()] })).toEqual({ shiftId: 1, source: 'rotation', overridden: false });
    expect(pickShift({ ...base, date: '2026-12-11', rotations: [rotation()] }).shiftId).toBe(2);
    expect(pickShift({ ...base, date: '2026-12-18', rotations: [rotation()] }).shiftId).toBe(3);
    expect(pickShift({ ...base, date: '2026-12-25', rotations: [rotation()] }).shiftId).toBe(1);
  });

  it('an archived rotation stops on its archive date; one without steps is ignored', () => {
    expect(pickShift({ ...base, date: '2026-12-11', rotations: [rotation({ archived_on: '2026-12-11' })] }).source).toBe('regular');
    expect(pickShift({ ...base, date: '2026-12-10', rotations: [rotation({ archived_on: '2026-12-11' })] }).source).toBe('rotation');
    expect(pickShift({ ...base, date: '2026-12-11', rotations: [rotation({ steps: [] })] }).source).toBe('regular');
  });
});
