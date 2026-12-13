import { z } from 'zod';

/** Horilla "Create Employee Shift": Name and Grace Time. */
export const shiftSchema = z.object({
  name: z.string().trim().min(1, 'Employee Shift is required'),
  grace_minutes: z.string(),
});
export type ShiftValues = z.infer<typeof shiftSchema>;
