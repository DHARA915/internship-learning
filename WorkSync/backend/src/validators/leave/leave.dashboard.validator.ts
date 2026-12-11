import { z } from 'zod';

export const leaveDashboardQuerySchema = z.object({ view: z.enum(['own', 'team']).default('team').catch('team') });
export type LeaveDashboardQuery = z.infer<typeof leaveDashboardQuerySchema>;
