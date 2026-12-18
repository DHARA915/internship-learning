import { z } from 'zod';

/**
 * A structure: its name, pay type, the components it is made of (their ids as text) and an optional description.
 * `sample_annual_basic` is only for the live preview under the form and is never saved.
 */
export const salaryStructureSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  pay_type: z.enum(['monthly', 'hourly']),
  sample_annual_basic: z.string().trim(),
  component_ids: z.array(z.string()).max(50, 'A structure can have at most 50 components'),
  is_active: z.boolean(),
  description: z.string().trim().max(255, 'Use at most 255 characters'),
});

export type SalaryStructureValues = z.infer<typeof salaryStructureSchema>;
