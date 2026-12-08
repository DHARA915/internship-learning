import { z } from 'zod';

/** Lookup lists that can be created from a dropdown's "Create New …" option. */
export const LOOKUP_TYPES = {
  'departments': { table: 'departments', label: 'Department' },
  'job-positions': { table: 'job_positions', label: 'Job Position', parent: 'department_id' },
  'job-roles': { table: 'job_roles', label: 'Job Role', parent: 'job_position_id' },
  'work-types': { table: 'work_types', label: 'Work Type' },
  'employee-types': { table: 'employee_types', label: 'Employee Type' },
  'shifts': { table: 'shifts', label: 'Shift' },
  'companies': { table: 'companies', label: 'Company' },
  'employee-tags': { table: 'employee_tags', label: 'Tag' },
} as const;
export type LookupType = keyof typeof LOOKUP_TYPES;

export const createLookupSchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(100),
  parent_id: z.union([z.number(), z.string()]).optional().nullable()
    .transform((value) => (value === '' || value === null || value === undefined ? null : Number(value)))
    .refine((value) => value === null || (Number.isInteger(value) && value > 0), 'Invalid selection'),
});
export type CreateLookupInput = z.infer<typeof createLookupSchema>;
