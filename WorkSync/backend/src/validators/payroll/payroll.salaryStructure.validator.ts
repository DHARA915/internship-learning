import { z } from 'zod';

export const salaryStructureQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false']).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
});
export type SalaryStructureQuery = z.infer<typeof salaryStructureQuerySchema>;

const overrideSchema = z.preprocess((value) => (value === '' || value === undefined ? null : value),
  z.coerce.number({ error: 'Enter the override as a number' }).min(0, 'The value cannot be negative').max(9_999_999_999, 'The value is too large')
    .refine((amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6, 'Use at most 2 decimals').nullable());

export const salaryStructureSchema = z.object({
  name: z.string({ error: 'Enter the name' }).trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  description: z.string().trim().max(255, 'Use at most 255 characters').nullish().transform((text) => text || null),
  components: z.array(z.object({
    component_id: z.coerce.number({ error: 'Choose a component' }).int('Choose a component').positive('Choose a component'),
    value_override: overrideSchema,
  })).max(50, 'A structure can have at most 50 components').default([]),
}).superRefine((input, context) => {
  const seen = new Set<number>();
  input.components.forEach((line, index) => {
    if (seen.has(line.component_id)) context.addIssue({ code: 'custom', path: ['components', index, 'component_id'], message: 'This component is already in the structure.' });
    seen.add(line.component_id);
  });
});
export type SalaryStructureInput = z.infer<typeof salaryStructureSchema>;
