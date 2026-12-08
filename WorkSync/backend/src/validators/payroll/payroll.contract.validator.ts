import { z } from 'zod';
import {
  CONTRACT_STATUSES, FILING_STATUSES, LEAVE_AMOUNT_BASES, LEAVE_AMOUNT_DIVISORS, PAY_FREQUENCIES, SALARY_STRUCTURES, WAGE_TYPES,
} from '../../constants/contract.js';

const REQUIRED = 'This field is required';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const toNull = (value: unknown) => (value === '' || value === undefined ? null : value);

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
  wage: z.preprocess((value) => (value === '' || value === null ? undefined : value), money.optional()).refine((value) => value !== undefined, REQUIRED),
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
  deduction_for_one_leave_amount: z.preprocess((value) => toNull(value) ?? 0, money),
  daily_leave_amount_base: z.enum(LEAVE_AMOUNT_BASES, { error: REQUIRED }),
  loss_of_pay_is_pretax: z.boolean().default(true),
  daily_leave_amount_divisor: z.enum(LEAVE_AMOUNT_DIVISORS, { error: REQUIRED }),
  note: z.preprocess(toNull, z.string().trim().max(1000).nullable()).transform((value) => value || null),
}).refine((item) => !item.contract_end_date || item.contract_end_date >= item.contract_start_date, {
  message: 'Contract end date cannot be before the start date', path: ['contract_end_date'],
});
export type ContractInput = z.infer<typeof contractSchema>;

export const currentContractQuery = z.object({ employee_id: z.coerce.number().int().positive() });

const id = z.coerce.number().int().positive();
const date = z.string().regex(DATE);
const amountParam = z.coerce.number().min(0);
/** Comma-separated list of allowed values, e.g. contract_status=draft,active */
const csvOf = <T extends readonly [string, ...string[]]>(list: T) => z.string().transform((value) => value.split(',').filter(Boolean))
  .pipe(z.array(z.enum(list)).min(1));

/** GET /api/contracts — search, filters, sort, paging (Horilla "Filter Contracts"). */
export const contractListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20),
  sort: z.enum(['contract_name', 'employee', 'contract_start_date', 'contract_end_date', 'wage', 'contract_status']).default('contract_start_date'),
  order: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(100).optional(),
  employee_id: id.optional(),
  wage_type: z.enum(WAGE_TYPES).optional(),
  filing_status: z.enum(FILING_STATUSES).optional(),
  pay_frequency: z.enum(PAY_FREQUENCIES).optional(),
  contract_status: csvOf(CONTRACT_STATUSES).optional(),
  company_id: id.optional(),
  department_id: id.optional(),
  job_position_id: id.optional(),
  job_role_id: id.optional(),
  shift_id: id.optional(),
  work_type_id: id.optional(),
  start_from: date.optional(),
  start_to: date.optional(),
  end_from: date.optional(),
  end_to: date.optional(),
  wage_min: amountParam.optional(),
  wage_max: amountParam.optional(),
});
export type ContractListQuery = z.infer<typeof contractListQuery>;

export const contractStatusBody = z.object({ contract_status: z.enum(CONTRACT_STATUSES, { error: 'Invalid status' }) });
export const contractIdsBody = z.object({ ids: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one contract').max(1000) });
