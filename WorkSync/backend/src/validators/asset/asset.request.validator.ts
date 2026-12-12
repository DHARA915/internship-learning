import { z } from 'zod';
import { companyToday } from '../../utils/companyTime.js';

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const status = z.enum(['requested', 'approved', 'rejected']).optional().catch(undefined);
const paging = {
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
};

/** My Assets list: the request status chips, "has a return", search and paging. */
export const myAssetQuerySchema = z.object({ status, return: z.enum(['any']).optional().catch(undefined), search: z.string().trim().max(100).optional(), ...paging });
export type MyAssetQuery = z.infer<typeof myAssetQuerySchema>;

/** Asset Requests (the approver's list). */
export const assetRequestQuerySchema = z.object({ status, search: z.string().trim().max(100).optional(), ...paging });
export type AssetRequestQuery = z.infer<typeof assetRequestQuerySchema>;

/** Return Requests (the approver's list): the request status and the condition the employee reported. */
export const assetReturnQuerySchema = z.object({
  status, condition: z.enum(['healthy', 'minor', 'major', 'lost']).optional().catch(undefined), search: z.string().trim().max(100).optional(), ...paging,
});
export type AssetReturnQuery = z.infer<typeof assetReturnQuerySchema>;

/** Ask for a kind of asset and say what for (also the edit while it waits); HR chooses the asset and the unit. */
export const assetRequestFormSchema = z.object({
  category_id: z.number({ error: 'Choose an asset category' }).int().positive('Choose an asset category'),
  description: z.string({ error: 'Enter a description' }).trim().min(1, 'Enter a description of what you need and why').max(1000, 'Use at most 1000 characters'),
});
export type AssetRequestForm = z.infer<typeof assetRequestFormSchema>;

/** Return an asset: the condition, the date and what to say about it; the photo is a separate file. */
export const assetReturnFormSchema = z.object({
  return_condition: z.enum(['healthy', 'minor', 'major', 'lost'], { error: 'Choose the condition it is returned in' }),
  return_date: z.string({ error: 'Enter the return date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date').refine((value) => new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value, 'Enter a valid date')
    .refine((value) => value <= companyToday(), 'The return date cannot be in the future'),
  note: optionalText(1000),
  remove_image: z.boolean().optional(),
});
export type AssetReturnForm = z.infer<typeof assetReturnFormSchema>;

/** Approve: which asset and which unit (serial number) is given. */
export const assetApproveSchema = z.object({
  asset_id: z.number({ error: 'Choose an asset' }).int().positive('Choose an asset'),
  asset_item_id: z.number({ error: 'Choose the item to give (by serial number)' }).int().positive('Choose the item to give (by serial number)'),
});
export type AssetApproveInput = z.infer<typeof assetApproveSchema>;

export const assetRejectSchema = z.object({ reason: z.string({ error: 'Enter the reason' }).trim().min(1, 'Enter the reason').max(500, 'Use at most 500 characters') });
