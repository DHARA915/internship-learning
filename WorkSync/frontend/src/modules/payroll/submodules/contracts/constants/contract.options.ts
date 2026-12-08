/** Option lists (stored value → label). Must match backend/src/constants/contract.ts. */
export const CONTRACT_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' }, { value: 'terminated', label: 'Terminated' },
] as const;
export const WAGE_TYPE_OPTIONS = [{ value: 'daily', label: 'Daily' }, { value: 'monthly', label: 'Monthly' }, { value: 'hourly', label: 'Hourly' }] as const;
export const PAY_FREQUENCY_OPTIONS = [{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'semi_monthly', label: 'Semi-Monthly' }] as const;
export const LEAVE_BASE_OPTIONS = [{ value: 'basic_pay', label: 'Basic pay' }, { value: 'monthly_ctc', label: 'Monthly CTC' }, { value: 'gross_pay', label: 'Gross pay' }] as const;
export const LEAVE_DIVISOR_OPTIONS = [{ value: 'working_days', label: 'Working days in the month' }, { value: 'calendar_days', label: 'Calendar days in the month' }] as const;
export const SALARY_STRUCTURE_OPTIONS = ['Standard', 'CTC Down'].map((value) => ({ value: value, label: value }));
export const FILING_STATUS_OPTIONS = [
  'Flat 10%', 'UK PAYE — England & NI (2025-26)', 'US Federal — Married Filing Jointly (2025)', 'US Federal — Single (2025)',
  'India — Old Regime (FY 2025-26)', 'India — New Regime (FY 2025-26)',
].map((value) => ({ value: value, label: value }));

/** "Basic Salary (per month)" — the unit follows the wage type. */
export const WAGE_UNIT: Record<string, string> = { daily: 'per day', monthly: 'per month', hourly: 'per hour' };
