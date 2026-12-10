import { z } from 'zod';

const isRealDate = (value: string) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isoDate = (label: string) => z.string({ error: `${label} is required` }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date').refine(isRealDate, 'Enter a valid date');
const id = z.coerce.number().int().positive();
const ids = (label: string) => z.array(id, { error: `Choose valid ${label}` }).max(500, `Choose at most 500 ${label}`).default([]).transform((chosen) => [...new Set(chosen)]);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const days = (label: string) => z.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).max(366, `${label} cannot be more than 366`)
  .refine((value) => Number.isInteger(value * 2), 'Use whole or half days (for example 1 or 1.5)');
const flag = z.enum(['true', 'false']).optional().catch(undefined);
const year = z.coerce.number().int().min(2000).max(2100).optional().catch(undefined);

/** Leave Types list. */
export const leaveTypeQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  payment: z.enum(['paid', 'unpaid']).optional().catch(undefined),
  is_active: flag,
});
export type LeaveTypeQuery = z.infer<typeof leaveTypeQuerySchema>;

export const leaveTypeSchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(100, 'Use at most 100 characters'),
  payment: z.enum(['paid', 'unpaid'], { error: 'Choose paid or unpaid' }).default('paid'),
  total_days: days('Days per year').default(0),
  require_approval: z.boolean().default(true),
  require_attachment: z.boolean().default(false),
  exclude_company_leaves: z.boolean().default(true),
  exclude_holidays: z.boolean().default(true),
  max_days_per_request: days('Longest request').nullish().transform((value) => value ?? null),
  reset_period: z.enum(['none', 'monthly', 'yearly'], { error: 'Choose when the balance resets' }).default('yearly'),
  reset_month: z.number().int().min(1, 'Choose a month').max(12, 'Choose a month').nullish().transform((value) => value ?? null),
  reset_day: z.number().int().min(1, 'Choose a day from 1 to 28').max(28, 'Choose a day from 1 to 28').nullish().transform((value) => value ?? null),
  carryforward: z.enum(['none', 'carry', 'carry_expire'], { error: 'Choose what carries forward' }).default('none'),
  carryforward_max: days('Carry forward limit').nullish().transform((value) => value ?? null),
  carryforward_expire_months: z.number().int().min(1, 'Use 1 to 36 months').max(36, 'Use 1 to 36 months').nullish().transform((value) => value ?? null),
  description: optionalText(500),
  is_active: z.boolean().default(true),
}).superRefine((value, context) => {
  const need = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (value.carryforward !== 'none' && value.carryforward_max === null) need('carryforward_max', 'Enter how many days can carry forward');
  if (value.carryforward === 'carry_expire' && value.carryforward_expire_months === null) need('carryforward_expire_months', 'Enter after how many months they expire');
  if (value.max_days_per_request !== null && value.max_days_per_request === 0) need('max_days_per_request', 'Leave it empty for no limit, or enter at least half a day');
}).transform((value) => ({
  // Fields that do not apply to the chosen option are cleared, so a type never keeps stale settings.
  ...value,
  // A yearly balance resets on 1 January unless another date is chosen; a monthly one on the 1st.
  reset_month: value.reset_period === 'yearly' ? (value.reset_month ?? 1) : null,
  reset_day: value.reset_period === 'none' ? null : (value.reset_day ?? 1),
  carryforward_max: value.carryforward === 'none' ? null : value.carryforward_max,
  carryforward_expire_months: value.carryforward === 'carry_expire' ? value.carryforward_expire_months : null,
}));
export type LeaveTypeInput = z.infer<typeof leaveTypeSchema>;

export const archiveSchema = z.object({ is_active: z.boolean({ error: 'Choose active or archived' }) });

/** Holidays list: search by name, and a year (holidays that fall in it, recurring ones included). */
export const holidayQuerySchema = z.object({ search: z.string().trim().max(100).optional(), year });
export type HolidayQuery = z.infer<typeof holidayQuerySchema>;

export const holidaySchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(150, 'Use at most 150 characters'),
  start_date: isoDate('Start date'),
  end_date: isoDate('End date'),
  is_recurring: z.boolean().default(false),
  is_for_all: z.boolean().default(true),
  company_id: id.nullish().transform((value) => value ?? null),
  description: optionalText(500),
  department_ids: ids('departments'),
  job_position_ids: ids('job positions'),
  employee_ids: ids('employees'),
}).superRefine((value, context) => {
  if (value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'End date cannot be before the start date' });
  if (!value.is_for_all && !value.department_ids.length && !value.job_position_ids.length && !value.employee_ids.length) {
    context.addIssue({ code: 'custom', path: ['department_ids'], message: 'Choose at least one department, job position or employee' });
  }
}).transform((value) => (value.is_for_all ? { ...value, department_ids: [], job_position_ids: [], employee_ids: [] } : value));
export type HolidayInput = z.infer<typeof holidaySchema>;

/** Company Leaves: a weekday (1 = Monday ... 7 = Sunday), every week or only the n-th one of the month. */
export const companyLeaveSchema = z.object({
  weekday: z.number({ error: 'Choose a weekday' }).int().min(1, 'Choose a weekday').max(7, 'Choose a weekday'),
  week_of_month: z.number().int().min(1, 'Choose 1st to 5th').max(5, 'Choose 1st to 5th').nullish().transform((value) => value ?? null),
  company_id: id.nullish().transform((value) => value ?? null),
});
export type CompanyLeaveInput = z.infer<typeof companyLeaveSchema>;

/** Restricted Leave Periods list. */
export const restrictedPeriodQuerySchema = z.object({ search: z.string().trim().max(100).optional(), year });
export type RestrictedPeriodQuery = z.infer<typeof restrictedPeriodQuerySchema>;

export const restrictedPeriodSchema = z.object({
  title: z.string({ error: 'Title is required' }).trim().min(1, 'Title is required').max(150, 'Use at most 150 characters'),
  start_date: isoDate('Start date'),
  end_date: isoDate('End date'),
  description: optionalText(500),
  department_ids: ids('departments'),
  job_position_ids: ids('job positions'),
  allowed_leave_type_ids: ids('leave types'),
}).superRefine((value, context) => {
  if (value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'End date cannot be before the start date' });
});
export type RestrictedPeriodInput = z.infer<typeof restrictedPeriodSchema>;
