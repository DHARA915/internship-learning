import { z } from 'zod';

/** Horilla "Employee Tags": Title and Color. */
export const employeeTagSchema = z.object({
  name: z.string().trim().min(1, 'Title is required'),
  color: z.string().trim().min(1, 'Color is required'),
});
export type EmployeeTagValues = z.infer<typeof employeeTagSchema>;
