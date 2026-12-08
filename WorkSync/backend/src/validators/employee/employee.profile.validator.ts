import { z } from 'zod';

const REQUIRED = 'This field is required';

export const noteSchema = z.object({
  description: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(2000, 'Note must be 2000 characters or fewer'),
});
export type NoteInput = z.infer<typeof noteSchema>;

/** Text field sent with the document file (multipart). */
export const documentTitleSchema = z.object({
  title: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(150),
});

export const HISTORY_MODELS = ['Personal Information', 'Work Information', 'Bank Information'] as const;

const optDate = z.string().optional().transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Enter a valid date');

export const historyQuerySchema = z.object({
  model: z.enum(HISTORY_MODELS).optional().or(z.literal('').transform(() => undefined)),
  from: optDate,
  to: optDate,
  sort: z.enum(['newest', 'oldest']).default('newest'),
  search: z.string().trim().max(100).optional(),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;
