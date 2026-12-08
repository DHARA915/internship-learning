import { z } from 'zod';

/** Create login: an employee without a login, an optional username (suggested from the work email), extra roles. */
export const createAccountSchema = z.object({
  employee_id: z.string().min(1, 'Choose an employee'),
  username: z.string().trim().refine((value) => value === '' || /^[A-Za-z0-9._@-]{3,50}$/.test(value), 'Use 3–50 letters, digits, dots, dashes, underscores or @'),
  role_ids: z.array(z.number()),
});
export type CreateAccountValues = z.infer<typeof createAccountSchema>;
