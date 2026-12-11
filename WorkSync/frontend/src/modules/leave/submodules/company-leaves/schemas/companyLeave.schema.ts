import { z } from 'zod';

/** A weekly off: a weekday, every week or only its n-th occurrence in the month, for one company or all. The selects hold their value as text. */
export const companyLeaveSchema = z.object({
  weekday: z.string().min(1, 'Choose a day'),
  week_of_month: z.string(),
  company_id: z.string(),
});
export type CompanyLeaveValues = z.infer<typeof companyLeaveSchema>;
