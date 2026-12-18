import { z } from 'zod';

const REQUIRED = 'This field is required';
const MAX_AMOUNT = 9_999_999_999;
/** Optional money text: empty, or a positive-or-zero number with at most 2 decimals. Same limits as the server. */
const amount = z.string().trim().refine((value) => !value || (/^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= MAX_AMOUNT), 'Enter a valid amount (up to 2 decimals)');
/** Contracts cover whole months (one contract, one payslip per month): they start on the 1st and end on a month's last day. */
const isFirstOfMonth = (value: string) => value.slice(8) === '01';
const isLastOfMonth = (value: string) => new Date(`${value}T00:00:00Z`).getUTCDate() === new Date(Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)), 0)).getUTCDate();
/** The 1st of the month a date falls in (what a contract starts on). */
export const firstOfMonth = (date: string) => `${date.slice(0, 7)}-01`;
const money = (value: string) => (value === '' ? NaN : Number(value));

/** Form values are strings/booleans (what inputs produce); the service converts them for the API. Rules mirror the server's contract validator. */
export const contractFormSchema = z.object({
  contract_name: z.string().trim().min(1, REQUIRED).max(150, 'Use 150 characters or fewer'),
  employee_id: z.string().min(1, REQUIRED),
  contract_status: z.string().min(1, REQUIRED),
  contract_start_date: z.string().min(1, REQUIRED),
  contract_end_date: z.string(),
  wage_type: z.string().min(1, REQUIRED),
  // Monthly only: an hourly contract is paid by its hourly wage.
  wage: amount.refine((value) => value === '' || Number(value) > 0, 'Basic salary must be more than 0'),
  hourly_wage: amount,
  monthly_ctc: amount,
  salary_structure_id: z.string(),
  department_id: z.string().min(1, REQUIRED),
  job_position_id: z.string().min(1, REQUIRED),
  job_role_id: z.string(),
  shift_id: z.string().min(1, REQUIRED),
  work_type_id: z.string().min(1, REQUIRED),
  deduct_leave_from_basic_pay: z.boolean(),
  calculate_daily_leave_amount: z.boolean(),
  deduction_for_one_leave_amount: amount,
  daily_leave_amount_base: z.string().min(1, REQUIRED),
  daily_leave_amount_divisor: z.string().min(1, REQUIRED),
  note: z.string().max(1000, 'Use 1000 characters or fewer'),
}).superRefine((item, ctx) => {
  const fail = (path: keyof typeof item, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (item.contract_start_date && !isFirstOfMonth(item.contract_start_date)) fail('contract_start_date', 'A contract starts on the 1st of a month: it covers whole months, and each month gets one payslip');
  if (item.contract_end_date && !isLastOfMonth(item.contract_end_date)) fail('contract_end_date', 'A contract ends on the last day of a month. Leave the end date empty if it renews every month');
  if (item.contract_end_date && item.contract_end_date < item.contract_start_date) fail('contract_end_date', 'Contract end date cannot be before the start date');
  if ((item.contract_status === 'expired' || item.contract_status === 'terminated') && !item.contract_end_date) fail('contract_end_date', 'An expired or terminated contract needs an end date');
  if (item.wage_type === 'hourly') {
    if (!(money(item.hourly_wage) > 0)) fail('hourly_wage', 'Enter the pay for one hour (more than 0)');
    return; // CTC and loss-of-pay settings belong to monthly pay
  }
  if (item.wage === '') fail('wage', REQUIRED);
  const wage = money(item.wage);
  if (item.monthly_ctc && money(item.monthly_ctc) < wage) fail('monthly_ctc', 'Monthly CTC cannot be less than the basic salary');
  const lop = item.deduct_leave_from_basic_pay;
  if (lop && item.calculate_daily_leave_amount && item.daily_leave_amount_base === 'monthly_ctc' && !item.monthly_ctc) fail('monthly_ctc', 'Enter the Monthly CTC: loss of pay is worked out from it');
  if (lop && !item.calculate_daily_leave_amount) {
    const fixed = money(item.deduction_for_one_leave_amount);
    if (!(fixed > 0)) fail('deduction_for_one_leave_amount', 'Enter the amount deducted for one day of leave (more than 0)');
    else if (fixed > wage) fail('deduction_for_one_leave_amount', 'One day of leave cannot cost more than the basic salary');
  }
});
export type ContractFormValues = z.infer<typeof contractFormSchema>;

export const emptyContractForm = (): ContractFormValues => ({
  contract_name: '', employee_id: '', contract_status: 'draft', contract_start_date: firstOfMonth(new Date().toISOString().slice(0, 10)), contract_end_date: '',
  wage_type: 'monthly', wage: '', hourly_wage: '', monthly_ctc: '', salary_structure_id: '',
  department_id: '', job_position_id: '', job_role_id: '', shift_id: '', work_type_id: '',
  deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, deduction_for_one_leave_amount: '0',
  daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days', note: '',
});
