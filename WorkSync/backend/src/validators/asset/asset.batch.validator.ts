import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

/** Asset Batches list: search by batch number or description, newest or oldest first. */
export const assetBatchQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
});
export type AssetBatchQuery = z.infer<typeof assetBatchQuerySchema>;

export const assetBatchSchema = z.object({
  batch_number: z.string({ error: 'Enter the batch number' }).trim().min(1, 'Enter the batch number').max(50, 'Use at most 50 characters'),
  description: optionalText(500),
});
export type AssetBatchInput = z.infer<typeof assetBatchSchema>;
