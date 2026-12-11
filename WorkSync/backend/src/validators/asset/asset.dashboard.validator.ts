import { z } from 'zod';

export const assetDashboardQuerySchema = z.object({ view: z.enum(['own', 'team']).default('team').catch('team') });
export type AssetDashboardQuery = z.infer<typeof assetDashboardQuerySchema>;
