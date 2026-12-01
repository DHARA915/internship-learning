import { z } from 'zod';

/** True for IANA zone names the runtime knows, e.g. "Asia/Kolkata", "UTC". */
const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** GET /api/admin/dashboard?days=30&tz=Asia/Kolkata */
export const dashboardQuerySchema = z.object({
  days: z.enum(['7', '30', '90'], 'days must be 7, 30 or 90').default('30').transform(Number),
  tz: z.string().max(64).refine(isTimeZone, 'Unknown time zone').default('UTC'),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
