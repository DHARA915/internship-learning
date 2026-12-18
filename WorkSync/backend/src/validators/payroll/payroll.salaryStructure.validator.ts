import { z } from 'zod';

export const salaryStructureQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false']).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
});
export type SalaryStructureQuery = z.infer<typeof salaryStructureQuerySchema>;

export const salaryStructureSchema = z.object({
  name: z.string({ error: 'Enter the name' }).trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  description: z.string().trim().max(255, 'Use at most 255 characters').nullish().transform((text) => text || null),
  pay_type: z.enum(['monthly', 'hourly'], { error: 'Choose Monthly or Hourly' }).default('monthly'),
  is_active: z.boolean({ error: 'Choose Active or Inactive' }).default(true),
  component_ids: z.array(z.coerce.number({ error: 'Choose valid components' }).int('Choose valid components').positive('Choose valid components'))
    .max(50, 'A structure can have at most 50 components').default([])
    .transform((ids) => [...new Set(ids)]),
});
export type SalaryStructureInput = z.infer<typeof salaryStructureSchema>;
