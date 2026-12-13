import { z } from 'zod';

export const jobRoleSchema = z.object({
  name: z.string().trim().min(1, 'Job Role is required').max(100),
  job_position_id: z.string().min(1, 'Job Position is required'),
});
export type JobRoleValues = z.infer<typeof jobRoleSchema>;
