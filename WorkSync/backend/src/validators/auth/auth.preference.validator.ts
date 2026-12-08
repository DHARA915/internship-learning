import { z } from 'zod';

/** "employee.listColumns", "configuration.columns.shift-schedules" … */
export const preferenceKeySchema = z.string().regex(/^[a-z][a-zA-Z0-9.-]{0,79}$/, 'Unknown preference');

/** Any small JSON value (column lists and orders are a few hundred bytes). */
export const preferenceBodySchema = z.object({
  value: z.json().refine((value) => value !== null && JSON.stringify(value).length <= 4000, 'Preference is too large'),
});

export type PreferenceBody = z.infer<typeof preferenceBodySchema>;
