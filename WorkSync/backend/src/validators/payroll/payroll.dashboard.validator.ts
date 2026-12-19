import { z } from 'zod';

/** `view=own` is my pay, `view=company` the company's (for the permission's scope "all"); `month` (YYYY-MM) is the finished month the company numbers are for. */
export const payrollDashboardQuery = z.object({
  view: z.enum(['own', 'company']).default('company').catch('company'),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().catch(undefined),
});
export type PayrollDashboardQuery = z.infer<typeof payrollDashboardQuery>;
