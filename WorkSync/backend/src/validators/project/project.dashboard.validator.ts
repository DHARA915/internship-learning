import { z } from 'zod';

/** `view`: "own" (my own work) or "team" (every project I manage) — ignored for a company-wide ("all" scope) viewer, who always sees everyone. */
export const projectDashboardQuerySchema = z.object({ view: z.enum(['own', 'team']).default('own').catch('own') });
export type ProjectDashboardQuery = z.infer<typeof projectDashboardQuerySchema>;
