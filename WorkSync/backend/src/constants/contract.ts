/** Contract option lists (Horilla payroll → contract). Stored values on the left; the frontend shows the labels. */
export const CONTRACT_STATUSES = ['draft', 'active', 'expired', 'terminated'] as const;
export const WAGE_TYPES = ['daily', 'monthly', 'hourly'] as const;
export const PAY_FREQUENCIES = ['weekly', 'monthly', 'semi_monthly'] as const;
export const LEAVE_AMOUNT_BASES = ['basic_pay', 'monthly_ctc', 'gross_pay'] as const;
export const LEAVE_AMOUNT_DIVISORS = ['working_days', 'calendar_days'] as const;
