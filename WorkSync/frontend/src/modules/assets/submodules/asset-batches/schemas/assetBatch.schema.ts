import { z } from 'zod';

/** Create / update an asset batch: a batch number and what it's for. */
export const assetBatchSchema = z.object({
  batch_number: z.string().trim().min(1, 'Batch Number is required'),
  description: z.string(),
});
export type AssetBatchValues = z.infer<typeof assetBatchSchema>;
