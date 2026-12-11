import { z } from 'zod';
import type { BasedOn } from '../types/rotationAssign.types';

const today = () => new Date().toLocaleDateString('en-CA');

export const DAY_OFF = 'off';

/** Change one employee's shift for a day or a range (a day off too). Removing a change needs no shift, so `clearing` skips that check. */
export const rosterEditSchema = (clearing: boolean) => z.object({
  date_from: z.string().min(1, 'From date is required'),
  date_to: z.string(),
  shift: z.string(),
}).superRefine((value, context) => {
  if (value.date_to && value.date_to < value.date_from) context.addIssue({ code: 'custom', path: ['date_to'], message: 'To date must be on or after the from date' });
  if (!clearing && !value.shift) context.addIssue({ code: 'custom', path: ['shift'], message: 'Choose a shift or Day off' });
});
export interface RosterEditValues { date_from: string; date_to: string; shift: string }

/** What decides a rotation form's rules besides its values. */
export interface RotationRules {
  editing: boolean;
  /** "Rotating Shift" or "Rotating Work Type", for the message. */
  rotationWord: string;
  superAdmin: boolean;
  /** The start date the assignment already has (when editing): keeping it is fine even if it is now past. */
  currentStartDate: string | null;
}

/** Horilla "Assign Rotating Shift / Work Type": Employees, the rotation, Start Date and Based On with the one field that goes with it. */
export const rotationAssignSchema = (rules: RotationRules) => z.object({
  employee_ids: z.array(z.string()).min(1, 'Select at least one employee'),
  rotation_id: z.string().min(1, `${rules.rotationWord} is required`),
  start_date: z.string().min(1, 'Start date is required'),
  based_on: z.enum(['after', 'weekend', 'monthly']),
  rotate_after_days: z.string(),
  rotate_every: z.string(),
}).superRefine((value, context) => {
  const problem = (path: keyof RotationAssignValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  const startChanged = rules.currentStartDate !== null && value.start_date !== rules.currentStartDate;
  if (value.start_date && !rules.superAdmin && (!rules.editing || startChanged) && value.start_date < today()) problem('start_date', "The start date can't be in the past");
  if (value.based_on === 'after') {
    const days = Number(value.rotate_after_days);
    if (!value.rotate_after_days) problem('rotate_after_days', 'Enter the number of days');
    else if (!Number.isInteger(days) || days < 1 || days > 365) problem('rotate_after_days', 'Enter a whole number from 1 to 365');
  } else if (!value.rotate_every) problem('rotate_every', value.based_on === 'weekend' ? 'Choose a weekday' : 'Choose a day of the month');
});
export interface RotationAssignValues { employee_ids: string[]; rotation_id: string; start_date: string; based_on: BasedOn; rotate_after_days: string; rotate_every: string }
