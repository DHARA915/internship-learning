import { z } from 'zod';

/** Employee → Configuration lists, as used in URLs (/api/configuration/:type). */
export const CONFIG_TYPES = [
  'shifts', 'shift-schedules', 'rotating-shifts', 'work-types', 'rotating-work-types',
  'employee-types', 'employee-tags', 'additional-info-fields', 'disciplinary-action-types',
] as const;
export type ConfigType = (typeof CONFIG_TYPES)[number];
export const isConfigType = (text: string): text is ConfigType => (CONFIG_TYPES as readonly string[]).includes(text);

export const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export const ACTION_TYPES = ['warning', 'suspension', 'dismissal'] as const;
export const FIELD_TYPES = ['text', 'number', 'date', 'select'] as const;

const id = z.coerce.number().int().positive();
const name = (label: string) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(100, 'Use at most 100 characters');
const requiredId = (label: string) => z.union([id, z.literal(''), z.null()], { error: `${label} is required` })
  .refine((value) => !!value, `${label} is required`).transform((value) => Number(value));
/** "HH:MM" (24 hours). */
const time = (label: string) => z.string({ error: `${label} is required` }).trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} is required (HH:MM)`);
const optionalTime = z.union([z.literal(''), z.null(), z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM')]).optional()
  .transform((value) => value || null);
/** Ordered list of 2–10 different ids (rotations). */
const steps = (label: string) => z.array(id, { error: `Choose at least 2 ${label}` })
  .min(2, `Choose at least 2 ${label}`).max(10, `Choose at most 10 ${label}`)
  .refine((ids) => new Set(ids).size === ids.length, `Each ${label.replace(/s$/, '')} can appear only once`);

export const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

const scheduleSchema = z.object({
  shift_id: requiredId('Shift'),
  day: z.enum(WEEK_DAYS, { error: 'Day is required' }),
  start_time: time('Start time'),
  end_time: time('End time'),
  minimum_working_hours: time('Minimum working hours'),
  is_night_shift: z.boolean().default(false),
  auto_checkout: z.boolean().default(false),
  auto_checkout_time: optionalTime,
}).superRefine((value, ctx) => {
  const start = minutesOf(value.start_time);
  const end = minutesOf(value.end_time);
  // A night shift ends the next day, so its end may be earlier than its start.
  if (!value.is_night_shift && end <= start) ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'End time must be after start time (tick Night shift if it ends the next day)' });
  if (value.is_night_shift && end === start) ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'End time must differ from start time' });
  const length = value.is_night_shift && end <= start ? end + 1440 - start : end - start;
  if (length > 0 && minutesOf(value.minimum_working_hours) > length) {
    ctx.addIssue({ code: 'custom', path: ['minimum_working_hours'], message: 'Cannot be longer than the shift' });
  }
  if (value.auto_checkout && !value.auto_checkout_time) ctx.addIssue({ code: 'custom', path: ['auto_checkout_time'], message: 'Auto check-out time is required' });
}).transform(({ minimum_working_hours, auto_checkout_time, ...rest }) => ({
  ...rest, minimum_working_minutes: minutesOf(minimum_working_hours), auto_checkout_time: rest.auto_checkout ? auto_checkout_time : null,
}));

/** Creating a schedule can cover several days at once (one row per day). */
export const scheduleDaysSchema = z.array(z.enum(WEEK_DAYS), { error: 'Day is required' }).min(1, 'Day is required')
  .transform((items) => [...new Set(items)]);

export const CONFIG_SCHEMAS = {
  shifts: z.object({
    name: name('Shift'),
    grace_minutes: z.union([z.literal(''), z.null(), z.coerce.number({ error: 'Enter a number' })]).optional()
      .transform((value) => (value === '' || value === null || value === undefined ? null : value))
      .refine((value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 120), 'Enter whole minutes between 0 and 120'),
  }),
  'shift-schedules': scheduleSchema,
  'rotating-shifts': z.object({ name: name('Rotating shift'), steps: steps('shifts') }),
  'work-types': z.object({ name: name('Work type') }),
  'rotating-work-types': z.object({ name: name('Rotating work type'), steps: steps('work types') }),
  'employee-types': z.object({ name: name('Employee type') }),
  'employee-tags': z.object({
    name: name('Tag'),
    color: z.string({ error: 'Colour is required' }).trim().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a colour').transform((value) => value.toLowerCase()),
  }),
  'additional-info-fields': z.object({
    name: name('Field name'),
    field_type: z.enum(FIELD_TYPES, { error: 'Field type is required' }),
    options: z.array(z.string().trim().min(1).max(100)).max(50, 'Use at most 50 options').default([])
      .transform((values) => [...new Set(values)]),
    help_text: z.union([z.literal(''), z.null(), z.string().trim().max(200, 'Use at most 200 characters')]).optional().transform((value) => value || null),
    is_required: z.boolean().default(false),
    is_active: z.boolean().default(true),
    sort_order: z.union([z.literal(''), z.null(), z.coerce.number({ error: 'Enter a number' })]).optional()
      .transform((value) => (value === '' || value === null || value === undefined ? 0 : value))
      .refine((value) => Number.isInteger(value) && value >= 0 && value <= 999, 'Enter a whole number between 0 and 999'),
  }).superRefine((field, ctx) => {
    if (field.field_type === 'select' && field.options.length < 2) ctx.addIssue({ code: 'custom', path: ['options'], message: 'A dropdown needs at least 2 options' });
  }).transform((field) => ({ ...field, options: field.field_type === 'select' ? field.options : [] })),
  'disciplinary-action-types': z.object({
    name: name('Title'),
    action_type: z.enum(ACTION_TYPES, { error: 'Action type is required' }),
    block_login: z.boolean().default(false),
  }).refine((data) => !(data.block_login && data.action_type === 'warning'), { path: ['block_login'], message: 'A warning cannot block login' }),
} satisfies Record<ConfigType, z.ZodType>;

export const configQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
});
export type ConfigQuery = z.infer<typeof configQuerySchema>;

export const configBulkDeleteSchema = z.object({ ids: z.array(id).min(1, 'Select at least one row').max(200).transform((ids) => [...new Set(ids)]) });
