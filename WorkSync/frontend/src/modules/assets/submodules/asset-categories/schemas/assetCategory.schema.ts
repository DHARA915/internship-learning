import { z } from 'zod';

/** Create / update an asset category: a name and what belongs in it. */
export const assetCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category Name is required'),
  description: z.string(),
});
export type AssetCategoryValues = z.infer<typeof assetCategorySchema>;
