import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

/** Asset Categories list: search by name, sorted by name. */
export const assetCategoryQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
});
export type AssetCategoryQuery = z.infer<typeof assetCategoryQuerySchema>;

export const assetCategorySchema = z.object({
  name: z.string({ error: 'Enter the category name' }).trim().min(1, 'Enter the category name').max(100, 'Use at most 100 characters'),
  description: optionalText(500),
});
export type AssetCategoryInput = z.infer<typeof assetCategorySchema>;
