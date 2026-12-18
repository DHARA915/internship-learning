import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);

/** The day the pay was given: a real date, not in the future. (Not before the month ended: the server checks that against each payslip.) */
export const markPaidSchema = z.object({
  paid_on: z.string().min(1, 'Enter the date the pay was given').refine((value) => value <= today(), "The pay date can't be in the future. Enter the day the pay was given."),
});
export type MarkPaidValues = z.infer<typeof markPaidSchema>;
export const emptyMarkPaid = (): MarkPaidValues => ({ paid_on: today() });
