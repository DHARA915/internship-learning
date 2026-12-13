import { z } from 'zod';

export const departmentSchema = z.object({
  name: z.string().trim().min(1, 'Department is required').max(100),
  manager_id: z.string(),
});
export type DepartmentValues = z.infer<typeof departmentSchema>;
