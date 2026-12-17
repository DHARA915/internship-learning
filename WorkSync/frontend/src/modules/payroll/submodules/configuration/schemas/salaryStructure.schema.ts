import { z } from 'zod';

/** A component row: the chosen component (its id as text) and an optional override, kept as typed text. */
const lineSchema = z.object({
  component_id: z.string().min(1, 'Choose a component'),
  value_override: z.string().trim(),
});

export const salaryStructureSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  description: z.string().trim().max(255, 'Use at most 255 characters'),
  components: z.array(lineSchema).max(50, 'A structure can have at most 50 components'),
});

export type SalaryStructureValues = z.infer<typeof salaryStructureSchema>;
export type SalaryStructureLineValues = z.infer<typeof lineSchema>;

/** The kind of calculation of each component the rows can choose, so an override is checked against the right limit (a percent is at most 100). */
export function structureSchemaFor(calcTypeOf: (componentId: string) => 'fixed' | 'percent_of_basic' | undefined) {
  return salaryStructureSchema.superRefine((input, context) => {
    const seen = new Set<string>();
    input.components.forEach((line, index) => {
      if (line.component_id && seen.has(line.component_id)) context.addIssue({ code: 'custom', path: ['components', index, 'component_id'], message: 'This component is already in the structure.' });
      seen.add(line.component_id);
      if (!line.value_override) return;
      const amount = Number(line.value_override);
      const fail = (message: string) => context.addIssue({ code: 'custom', path: ['components', index, 'value_override'], message });
      if (Number.isNaN(amount)) return fail('Enter the override as a number');
      if (amount < 0) return fail('The value cannot be negative');
      if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) return fail('Use at most 2 decimals');
      if (calcTypeOf(line.component_id) === 'percent_of_basic' && (amount <= 0 || amount > 100)) fail('A percent must be above 0 and at most 100');
    });
  });
}
