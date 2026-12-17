import { z } from 'zod';

const REQUIRED = 'This field is required';
const amount = z.string().trim().refine((value) => !value || (/^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= 9_999_999_999), 'Enter a valid amount');

/** Form values are strings/booleans (what inputs produce); the service converts them for the API. */
export const contractFormSchema = z.object({
  contract_name: z.string().trim().min(1, REQUIRED).max(150),
  employee_id: z.string().min(1, REQUIRED),
  contract_status: z.string().min(1, REQUIRED),
  contract_start_date: z.string().min(1, REQUIRED),
  contract_end_date: z.string(),
  wage_type: z.string().min(1, REQUIRED),
  pay_frequency: z.string().min(1, REQUIRED),
  wage: amount.refine((value) => value !== '', REQUIRED),
  hourly_wage: amount,
  monthly_ctc: amount,
  filing_status: z.string(),
  salary_structure_id: z.string(),
  department_id: z.string(),
  job_position_id: z.string(),
  job_role_id: z.string(),
  shift_id: z.string(),
  work_type_id: z.string(),
  deduct_leave_from_basic_pay: z.boolean(),
  calculate_daily_leave_amount: z.boolean(),
  deduction_for_one_leave_amount: amount,
  daily_leave_amount_base: z.string().min(1, REQUIRED),
  loss_of_pay_is_pretax: z.boolean(),
  daily_leave_amount_divisor: z.string().min(1, REQUIRED),
  note: z.string().max(1000),
}).refine((item) => !item.contract_end_date || item.contract_end_date >= item.contract_start_date, {
  message: 'Contract end date cannot be before the start date', path: ['contract_end_date'],
});
export type ContractFormValues = z.infer<typeof contractFormSchema>;

export const emptyContractForm = (): ContractFormValues => ({
  contract_name: '', employee_id: '', contract_status: 'draft', contract_start_date: new Date().toISOString().slice(0, 10), contract_end_date: '',
  wage_type: 'monthly', pay_frequency: 'monthly', wage: '', hourly_wage: '', monthly_ctc: '', filing_status: '', salary_structure_id: '',
  department_id: '', job_position_id: '', job_role_id: '', shift_id: '', work_type_id: '',
  deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, deduction_for_one_leave_amount: '0',
  daily_leave_amount_base: 'basic_pay', loss_of_pay_is_pretax: true, daily_leave_amount_divisor: 'working_days', note: '',
});
