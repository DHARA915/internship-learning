import { stepIndexOn, type RotationRule } from './rotation.js';

/**
 * Which shift an employee works on a day. One rule, used by the Shift Roster and by the Attendance clock, so a swap,
 * a rotation or a roster change moves both together.
 *
 * Order: a roster entry for that day wins, then an approved shift request / swap, then the rotation, then the employee's
 * own (regular) shift.
 */
export interface ShiftRequestInput {
  employee_id: number;
  reallocate_to: number | null;
  shift_id: number;
  previous_shift_id: number | null;
  requested_date: string;
  requested_till: string | null;
  is_permanent: boolean;
}
export interface RotationInput extends RotationRule { archived_on: string | null; steps: number[] }
export interface RosterOverrideInput { shift_id: number | null }

export type ShiftSource = 'roster' | 'request' | 'rotation' | 'regular';

export interface ShiftChoice {
  /** The shift of the day; null = no shift (or a day off set in the roster). */
  shiftId: number | null;
  source: ShiftSource;
  /** A roster entry exists for that day (shiftId null then means a day off). */
  overridden: boolean;
}

export interface ShiftChoiceInput {
  employeeId: number;
  /** The shift on the employee's work info. */
  regularShiftId: number | null;
  date: string;
  /** Approved requests that involve the employee (their own, or swaps they are the partner of). */
  requests: ShiftRequestInput[];
  rotations: RotationInput[];
  override?: RosterOverrideInput;
}

export function pickShift({ employeeId, regularShiftId, date, requests, rotations, override }: ShiftChoiceInput): ShiftChoice {
  if (override) return { shiftId: override.shift_id, source: 'roster', overridden: true };
  const request = requests.find((candidate) => candidate.requested_date <= date && (candidate.is_permanent || (candidate.requested_till ?? '') >= date));
  const rotation = rotations.find((candidate) => date >= candidate.start_date && (!candidate.archived_on || date < candidate.archived_on) && candidate.steps.length);
  if (request) {
    return { shiftId: request.employee_id === employeeId ? request.shift_id : request.previous_shift_id, source: 'request', overridden: false };
  }
  if (rotation) {
    return { shiftId: rotation.steps[stepIndexOn(rotation, date, rotation.steps.length)] ?? regularShiftId, source: 'rotation', overridden: false };
  }
  return { shiftId: regularShiftId, source: 'regular', overridden: false };
}
