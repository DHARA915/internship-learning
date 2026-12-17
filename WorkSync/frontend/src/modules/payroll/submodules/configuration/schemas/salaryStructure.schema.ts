import { z } from 'zod';

/** A structure: its name, the components it is made of (their ids as text) and an optional description. */
export const salaryStructureSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  component_ids: z.array(z.string()).max(50, 'A structure can have at most 50 components'),
  is_active: z.boolean(),
  description: z.string().trim().max(255, 'Use at most 255 characters'),
});

export type SalaryStructureValues = z.infer<typeof salaryStructureSchema>;
