import { z } from 'zod';
import {
  CONTRACT_STATUSES, FILING_STATUSES, LEAVE_AMOUNT_BASES, LEAVE_AMOUNT_DIVISORS, PAY_FREQUENCIES, SALARY_STRUCTURES, WAGE_TYPES,
} from '../constants/contract.js';

const REQUIRED = 'This field is required';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const toNull = (v: unknown) => (v === '' || v === undefined ? null : v);

const money = z.number({ error: 'Enter a valid amount' }).min(0, 'Amount cannot be negative').max(9_999_999_999, 'Amount is too large');
const optMoney = z.preprocess(toNull, money.nullable());
const optId = z.preprocess(toNull, z.number().int().positive('Invalid selection').nullable());
const optEnum = <T extends readonly [string, ...string[]]>(list: T) => z.preprocess(toNull, z.enum(list, { error: 'Invalid selection' }).nullable());

/** Create / update contract body (Horilla "Contract" form). */
export const contractSchema = z.object({
  contract_name: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(150),
  employee_id: z.number({ error: REQUIRED }).int().positive(REQUIRED),
  contract_status: z.enum(CONTRACT_STATUSES).default('draft'),
  contract_start_date: z.string({ error: REQUIRED }).regex(DATE, REQUIRED),
  contract_end_date: z.preprocess(toNull, z.string().regex(DATE, 'Enter a valid date').nullable()),
  wage_type: z.enum(WAGE_TYPES, { error: REQUIRED }),
  pay_frequency: z.enum(PAY_FREQUENCIES, { error: REQUIRED }),
  wage: z.preprocess((v) => (v === '' || v === null ? undefined : v), money.optional()).refine((v) => v !== undefined, REQUIRED),
  hourly_wage: optMoney,
  monthly_ctc: optMoney,
  filing_status: optEnum(FILING_STATUSES),
  salary_structure: optEnum(SALARY_STRUCTURES),
  department_id: optId,
  job_position_id: optId,
  job_role_id: optId,
  shift_id: optId,
  work_type_id: optId,
  deduct_leave_from_basic_pay: z.boolean().default(true),
  calculate_daily_leave_amount: z.boolean().default(true),
  deduction_for_one_leave_amount: z.preprocess((v) => toNull(v) ?? 0, money),
  daily_leave_amount_base: z.enum(LEAVE_AMOUNT_BASES, { error: REQUIRED }),
  loss_of_pay_is_pretax: z.boolean().default(true),
  daily_leave_amount_divisor: z.enum(LEAVE_AMOUNT_DIVISORS, { error: REQUIRED }),
  note: z.preprocess(toNull, z.string().trim().max(1000).nullable()).transform((v) => v || null),
}).refine((c) => !c.contract_end_date || c.contract_end_date >= c.contract_start_date, {
  message: 'Contract end date cannot be before the start date', path: ['contract_end_date'],
});
export type ContractInput = z.infer<typeof contractSchema>;

export const currentContractQuery = z.object({ employee_id: z.coerce.number().int().positive() });
