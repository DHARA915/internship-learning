import { z } from 'zod';

export const dashboardQuerySchema = z.object({ view: z.enum(['own', 'team']).default('team').catch('team') });
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
