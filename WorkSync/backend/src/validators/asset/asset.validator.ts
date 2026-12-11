import { z } from 'zod';
import { companyToday } from '../../utils/companyTime.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const isoDate = (label: string) => z.string({ error: `Enter the ${label}` }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
  .refine((value) => new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value, 'Enter a valid date');
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

export const MAX_QUANTITY = 500;

/** Assets list: search, quick filters (status, warranty), drawer filters and paging. */
export const assetQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['available', 'not_available']).optional().catch(undefined),
  warranty: z.enum(['expired', 'active', 'none']).optional().catch(undefined),
  category_id: optionalId,
  batch_id: optionalId,
  purchase_from: optionalDate,
  purchase_to: optionalDate,
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type AssetQuery = z.infer<typeof assetQuerySchema>;

const fields = {
  name: z.string({ error: 'Enter the asset name' }).trim().min(1, 'Enter the asset name').max(150, 'Use at most 150 characters'),
  purchase_date: isoDate('purchase date').refine((value) => value <= companyToday(), 'The purchase date cannot be in the future'),
  cost_per_item: z.number({ error: 'Enter the cost of one item' }).min(0, 'The cost cannot be negative').max(99999999.99, 'Enter a smaller cost')
    .refine((value) => Math.round(value * 100) / 100 === value, 'Use at most 2 decimals'),
  category_id: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
  batch_id: z.number({ error: 'Choose a batch' }).int().positive('Choose a batch'),
  warranty_expiry: z.string().nullish().transform((value) => value || null).pipe(isoDate('warranty expiry date').nullable()),
  description: optionalText(1000),
};
const warrantyAfterPurchase = (value: { purchase_date: string; warranty_expiry: string | null }, context: z.RefinementCtx) => {
  if (value.warranty_expiry && value.warranty_expiry < value.purchase_date) context.addIssue({ code: 'custom', path: ['warranty_expiry'], message: 'The warranty cannot end before the purchase date' });
};
const serialStart = z.string({ error: 'Enter the first serial number' }).trim().min(1, 'Enter the first serial number').max(60, 'Use at most 60 characters');
const quantity = z.number({ error: 'Enter how many items to create' }).int('Use a whole number').min(1, 'Create at least 1 item').max(MAX_QUANTITY, `Create at most ${MAX_QUANTITY} items at once`);

/** Create: the asset and how many items to make from the serial series. */
export const assetCreateSchema = z.object({ ...fields, serial_start: serialStart, quantity }).superRefine(warrantyAfterPurchase);
export type AssetCreateInput = z.infer<typeof assetCreateSchema>;

/** Edit: serial series and quantity are fixed once items exist (items are managed one by one). */
export const assetUpdateSchema = z.object(fields).superRefine(warrantyAfterPurchase);
export type AssetUpdateInput = z.infer<typeof assetUpdateSchema>;

/** Live check under the Create Asset form: the first and last serial and any that already exist. */
export const assetPreviewSchema = z.object({
  serial_start: z.string().trim().max(60).default(''),
  quantity: z.coerce.number().int().min(1).max(MAX_QUANTITY).catch(1).default(1),
});
export type AssetPreviewQuery = z.infer<typeof assetPreviewSchema>;

export const assetItemQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  status: z.enum(['available', 'allocated', 'damaged', 'lost']).optional().catch(undefined),
});
export type AssetItemQuery = z.infer<typeof assetItemQuerySchema>;

/** Edit one item: its serial number and, while nobody holds it, whether it can be given out. */
export const assetItemSchema = z.object({
  serial_no: z.string({ error: 'Enter the serial number' }).trim().min(1, 'Enter the serial number').max(80, 'Use at most 80 characters'),
  status: z.enum(['available', 'damaged', 'lost'], { error: 'Choose available, damaged or lost' }),
});
export type AssetItemInput = z.infer<typeof assetItemSchema>;
