import { z } from 'zod';

/** Horilla "Additional Info Fields": Step 1 (Field) then Step 2 (Order). */
export const additionalInfoFieldSchema = z.object({
  name: z.string().trim().min(1, 'Label is required'),
  field_type: z.enum(['text', 'number', 'date', 'select']),
  help_text: z.string(),
  options: z.string(),
  is_required: z.boolean(),
  is_active: z.boolean(),
  sort_order: z.string(),
}).superRefine((value, context) => {
  if (value.field_type !== 'select') return;
  const lines = value.options.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) context.addIssue({ code: 'custom', path: ['options'], message: 'A dropdown needs at least 2 options' });
});
export type AdditionalInfoFieldValues = z.infer<typeof additionalInfoFieldSchema>;
