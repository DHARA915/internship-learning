/** Contract option lists (Horilla payroll → contract). Stored values on the left; the frontend shows the labels. */
export const CONTRACT_STATUSES = ['draft', 'active', 'expired', 'terminated'] as const;
export const WAGE_TYPES = ['daily', 'monthly', 'hourly'] as const;
export const PAY_FREQUENCIES = ['weekly', 'monthly', 'semi_monthly'] as const;
export const LEAVE_AMOUNT_BASES = ['basic_pay', 'monthly_ctc', 'gross_pay'] as const;
export const LEAVE_AMOUNT_DIVISORS = ['working_days', 'calendar_days'] as const;
export const SALARY_STRUCTURES = ['Standard', 'CTC Down'] as const;
export const FILING_STATUSES = [
  'Flat 10%',
  'UK PAYE — England & NI (2025-26)',
  'US Federal — Married Filing Jointly (2025)',
  'US Federal — Single (2025)',
  'India — Old Regime (FY 2025-26)',
  'India — New Regime (FY 2025-26)',
] as const;
