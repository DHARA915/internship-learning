import { z } from 'zod';

/** Horilla "Disciplinary Action Type": Title, Action Type, and Login Block (suspension/dismissal only). */
export const disciplinaryActionTypeSchema = z.object({
  name: z.string().trim().min(1, 'Title is required'),
  action_type: z.string().min(1, 'Action Type is required'),
  block_login: z.boolean(),
});
export type DisciplinaryActionTypeValues = z.infer<typeof disciplinaryActionTypeSchema>;
