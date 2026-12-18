/** Contract option lists (Horilla payroll → contract). Stored values on the left; the frontend shows the labels. */
export const CONTRACT_STATUSES = ['draft', 'active', 'expired', 'terminated'] as const;
/** Monthly = a fixed wage for the month; Hourly = paid for the hours worked. Payslips are always made once a month, so there is no pay frequency to choose. */
export const WAGE_TYPES = ['monthly', 'hourly'] as const;
export const LEAVE_AMOUNT_BASES = ['basic_pay', 'monthly_ctc', 'gross_pay'] as const;
export const LEAVE_AMOUNT_DIVISORS = ['working_days', 'calendar_days'] as const;
