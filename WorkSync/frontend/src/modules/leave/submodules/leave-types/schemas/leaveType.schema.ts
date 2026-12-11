import { z } from 'zod';

/** Whole or half days within 0 to 366; empty is allowed (the caller decides what empty means). */
const isHalfDays = (value: string) => value.trim() === '' || (Number(value) >= 0 && Number(value) <= 366 && Number.isInteger(Number(value) * 2));
const isWholeIn = (value: string, max: number) => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= max;
const isEmpty = (value: string) => value.trim() === '';

/**
 * A leave type as the form holds it: numbers are typed text (they become numbers, or null when empty, on save). The same rules the server applies,
 * so a mistake is shown under its field before anything is sent.
 */
export const leaveTypeSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  payment: z.string(),
  total_days: z.string(),
  max_days_per_request: z.string(),
  require_approval: z.boolean(),
  /** none = no attachment, always = every request, after = only a leave longer than `attachment_after_days`. */
  attachment: z.enum(['none', 'always', 'after']),
  exclude_company_leaves: z.boolean(),
  exclude_holidays: z.boolean(),
  reset_period: z.string(),
  reset_month: z.string(),
  reset_day: z.string(),
  carryforward: z.string(),
  carryforward_max: z.string(),
  carryforward_expire_months: z.string(),
  description: z.string(),
  is_active: z.boolean(),
  max_days_per_month: z.string(),
  allow_half_day: z.boolean(),
  min_notice_days: z.string(),
  eligible_gender: z.string(),
  min_service_months: z.string(),
  attachment_after_days: z.string(),
}).superRefine((value, context) => {
  const problem = (path: keyof LeaveTypeValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (!isHalfDays(value.total_days)) problem('total_days', 'Use whole or half days from 0 to 366');
  if (!isHalfDays(value.max_days_per_request) || (!isEmpty(value.max_days_per_request) && Number(value.max_days_per_request) === 0)) problem('max_days_per_request', 'Leave it empty for no limit, or enter whole or half days');
  if (!isEmpty(value.max_days_per_month)) {
    const monthly = Number(value.max_days_per_month);
    if (!isHalfDays(value.max_days_per_month) || monthly === 0) problem('max_days_per_month', 'Leave it empty for no limit, or enter whole or half days');
    else if (monthly > 31) problem('max_days_per_month', 'A month has at most 31 days');
    else if (Number(value.total_days) > 0 && monthly > Number(value.total_days)) problem('max_days_per_month', 'Days per month cannot be more than days per year');
  }
  if (!isWholeIn(value.min_notice_days, 365)) problem('min_notice_days', 'Use whole days from 0 to 365');
  if (!isWholeIn(value.min_service_months, 120)) problem('min_service_months', 'Use whole months from 0 to 120');
  if (value.attachment === 'after' && (isEmpty(value.attachment_after_days) || !isHalfDays(value.attachment_after_days) || Number(value.attachment_after_days) === 0)) problem('attachment_after_days', 'Enter after how many days an attachment is needed (whole or half days)');
  if (value.carryforward !== 'none' && (isEmpty(value.carryforward_max) || !isHalfDays(value.carryforward_max))) problem('carryforward_max', 'Enter how many days can carry forward');
  if (value.carryforward === 'carry_expire') {
    const months = Number(value.carryforward_expire_months);
    if (!Number.isInteger(months) || months < 1 || months > 36) problem('carryforward_expire_months', 'Enter 1 to 36 months');
  }
});
export type LeaveTypeValues = z.infer<typeof leaveTypeSchema>;
