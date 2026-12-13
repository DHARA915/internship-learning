import { z } from 'zod';

export const jobPositionSchema = z.object({
  name: z.string().trim().min(1, 'Job Position is required').max(100),
  department_id: z.string().min(1, 'Department is required'),
});
export type JobPositionValues = z.infer<typeof jobPositionSchema>;
