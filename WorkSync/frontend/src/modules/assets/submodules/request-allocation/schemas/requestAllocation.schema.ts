import { z } from 'zod';

/** Ask for a kind of asset and say what for (also the change while it waits); HR chooses the asset and the unit. */
export const requestSchema = z.object({
  category_id: z.string().min(1, 'Choose an asset category'),
  description: z.string().trim().min(1, 'Enter a description of what you need and why').max(1000, 'Use at most 1000 characters'),
});
export type RequestValues = z.infer<typeof requestSchema>;

/** Return an asset: the condition, the date (not in the future, not before it was given) and the optional photo. */
export const returnSchema = (today: string, assignedAt: string) => z.object({
  return_condition: z.string().min(1, 'Choose the condition it is returned in'),
  return_date: z.string().min(1, 'Enter the return date'),
  note: z.string().max(1000, 'Use at most 1000 characters'),
  image: z.array(z.instanceof(File)),
  keep_saved_image: z.boolean(),
}).superRefine((value, context) => {
  if (value.return_date && value.return_date > today) context.addIssue({ code: 'custom', path: ['return_date'], message: 'The return date cannot be in the future' });
  else if (value.return_date && value.return_date < assignedAt) context.addIssue({ code: 'custom', path: ['return_date'], message: 'The return date cannot be before the day it was given' });
});
export type ReturnValues = z.infer<ReturnType<typeof returnSchema>>;

/** Approve: which asset and which unit (serial number) is given, and an optional photo. */
export const approveSchema = z.object({
  asset_id: z.string().min(1, 'Choose an asset'),
  asset_item_id: z.string().min(1, 'Choose the item to give (by serial number)'),
  image: z.array(z.instanceof(File)),
});
export type ApproveValues = z.infer<typeof approveSchema>;
