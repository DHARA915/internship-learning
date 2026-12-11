import { z } from 'zod';

/** What the chosen leave type and the balance being edited decide about the form. Mirrors the server's checks. */
export interface AssignLeaveRules {
  /** Editing one balance (the person and the type are fixed) instead of assigning to many. */
  editing: boolean;
  typeName: string | undefined;
  /** The type carries no days forward, so the figure must be 0. */
  carriesNothing: boolean;
  /** The most carried-forward days the type allows. */
  carryMax: number;
  /** The figure a balance already has: kept as it is even when the type now allows less (the server only checks a changed figure). */
  currentCarry: number | undefined;
}

const isHalfDays = (value: string) => value.trim() !== '' && Number(value) >= 0 && Number(value) <= 366 && Number.isInteger(Number(value) * 2);

/** Assign leave to people, or change one balance. Numbers are typed text until saved. */
export const assignLeaveSchema = (rules: AssignLeaveRules) => z.object({
  employee_ids: z.array(z.string()),
  leave_type_id: z.string(),
  days: z.string(),
  carryforward_days: z.string(),
  assigned_date: z.string().min(1, 'Assigned date is required'),
  note: z.string(),
}).superRefine((value, context) => {
  const problem = (path: keyof AssignLeaveValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (!rules.editing && !value.employee_ids.length) problem('employee_ids', 'Choose at least one employee');
  if (!rules.editing && !value.leave_type_id) problem('leave_type_id', 'Choose a leave type');
  if (!isHalfDays(value.days) || (!rules.editing && Number(value.days) <= 0)) problem('days', `Use whole or half days from ${rules.editing ? '0' : '0.5'} to 366`);
  if (!isHalfDays(value.carryforward_days)) problem('carryforward_days', 'Use whole or half days from 0 to 366');
  else if (Number(value.carryforward_days) > rules.carryMax && Number(value.carryforward_days) !== rules.currentCarry) {
    problem('carryforward_days', rules.carriesNothing ? `${rules.typeName} does not carry days forward, so this must be 0` : `${rules.typeName ?? 'This leave type'} carries forward at most ${rules.carryMax} ${rules.carryMax === 1 ? 'day' : 'days'}`);
  }
});
export type AssignLeaveValues = { employee_ids: string[]; leave_type_id: string; days: string; carryforward_days: string; assigned_date: string; note: string };
