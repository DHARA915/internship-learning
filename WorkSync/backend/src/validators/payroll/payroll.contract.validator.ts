import { z } from 'zod';
import {
  CONTRACT_STATUSES, LEAVE_AMOUNT_BASES, LEAVE_AMOUNT_DIVISORS, WAGE_TYPES,
} from '../../constants/contract.js';

const REQUIRED = 'This field is required';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 9_999_999_999;
const toNull = (value: unknown) => (value === '' || value === undefined ? null : value);
const twoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
/** A real calendar date written YYYY-MM-DD ("2026-02-30" is not one). */
const realDate = (value: string) => DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** An amount of money: a number with at most 2 decimals, never negative, never absurd. `what` names it in the message. */
const amount = (what: string) => z.number({ error: `Enter the ${what} as a number` }).min(0, `The ${what} can't be negative`).max(MAX_AMOUNT, `The ${what} is too large`).refine(twoDecimals, `Use at most 2 decimals for the ${what}`);
const optAmount = (what: string) => z.preprocess(toNull, amount(what).nullable());
/** An id from a dropdown: required ones say what to choose. */
const requiredId = (what: string) => z.number({ error: `Choose the ${what}` }).int(`Choose the ${what}`).positive(`Choose the ${what}`);
const optId = z.preprocess(toNull, z.number().int().positive('Invalid selection').nullable());
/** Contracts cover whole calendar months, so every month has exactly one contract and one payslip: they start on the 1st and end on a month's last day. */
const isFirstOfMonth = (value: string) => value.slice(8) === '01';
const isLastOfMonth = (value: string) => new Date(`${value}T00:00:00Z`).getUTCDate() === new Date(Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)), 0)).getUTCDate();
const dateField = (what: string) => z.string({ error: `Enter the ${what}` }).regex(DATE, `Enter the ${what}`).refine(realDate, `Enter a real ${what}`);

/**
 * Create / update contract body. A contract feeds payslips, so what a payslip needs is required (annual basic or hourly wage, dates, placement, shift, work type) and the
 * loss-of-pay settings are checked as a set: a setting that is switched off is not asked for and is stored as its neutral value.
 */
export const contractSchema = z.object({
  contract_name: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(150, 'Use at most 150 characters'),
  employee_id: requiredId('employee'),
  contract_status: z.enum(CONTRACT_STATUSES).default('draft'),
  contract_start_date: dateField('start date'),
  contract_end_date: z.preprocess(toNull, dateField('end date').nullable()),
  wage_type: z.enum(WAGE_TYPES, { error: 'Choose the wage type' }),
  // Monthly: the yearly basic salary (the structure's allowances are added to it, its deductions taken off). Hourly: the hourly wage.
  annual_basic: optAmount('annual basic salary'),
  hourly_wage: optAmount('hourly wage'),
  salary_structure_id: optId,
  // Monthly only: are the company's PF and gratuity counted in the CTC? (The rates are in the payroll settings; take-home never changes with it.)
  employer_contributions: z.boolean().default(false),
  department_id: requiredId('department'),
  job_position_id: requiredId('job position'),
  job_role_id: optId,
  shift_id: requiredId('shift'),
  work_type_id: requiredId('work type'),
  deduct_leave_from_basic_pay: z.boolean().default(true),
  calculate_daily_leave_amount: z.boolean().default(true),
  deduction_for_one_leave_amount: z.preprocess((value) => toNull(value) ?? 0, amount('amount for one leave day')),
  daily_leave_amount_base: z.enum(LEAVE_AMOUNT_BASES, { error: 'Choose what the daily amount is calculated from' }),
  daily_leave_amount_divisor: z.enum(LEAVE_AMOUNT_DIVISORS, { error: 'Choose what the daily amount is divided by' }),
  note: z.preprocess(toNull, z.string().trim().max(1000, 'Use at most 1000 characters').nullable()).transform((value) => value || null),
}).superRefine((item, context) => {
  const fail = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (!isFirstOfMonth(item.contract_start_date)) fail('contract_start_date', 'A contract starts on the 1st of a month: it covers whole months, and each month gets one payslip');
  if (item.contract_end_date && !isLastOfMonth(item.contract_end_date)) fail('contract_end_date', "A contract ends on the last day of a month. Leave the end date empty if it renews every month");
  if (item.contract_end_date && item.contract_end_date < item.contract_start_date) fail('contract_end_date', 'The end date cannot be before the start date');
  if ((item.contract_status === 'expired' || item.contract_status === 'terminated') && !item.contract_end_date) fail('contract_end_date', 'Enter the end date: an expired or terminated contract has ended');
  if (item.wage_type === 'hourly') {
    if (item.hourly_wage === null || item.hourly_wage <= 0) fail('hourly_wage', 'Enter the hourly wage for an hourly contract');
    return; // loss-of-pay settings and the annual basic belong to monthly pay: an hourly contract is paid for the hours worked
  }
  if (item.annual_basic === null || item.annual_basic <= 0) fail('annual_basic', 'Enter the annual basic salary');
  if (item.salary_structure_id === null) fail('salary_structure_id', 'Choose the salary structure: it says which allowances are added to the basic and which deductions are taken off');
  if (!item.deduct_leave_from_basic_pay) return;
  if (!item.calculate_daily_leave_amount) {
    if (item.deduction_for_one_leave_amount <= 0) fail('deduction_for_one_leave_amount', 'Enter the amount deducted for one day of leave');
    else if (item.annual_basic !== null && item.deduction_for_one_leave_amount > item.annual_basic / 12) fail('deduction_for_one_leave_amount', "The amount for one day can't be more than the monthly basic salary");
  }
}).transform((item) => {
  const hourly = item.wage_type === 'hourly';
  return {
    ...item,
    // `wage` is the monthly pay figure the lists show: the hourly wage, or the monthly basic (annual ÷ 12).
    wage: (hourly ? item.hourly_wage : Math.round(((item.annual_basic ?? 0) / 12) * 100) / 100) as number,
    annual_basic: hourly ? null : item.annual_basic,
    // An hourly contract has no fixed monthly pay to add the company's share to.
    employer_contributions: hourly ? false : item.employer_contributions,
    pay_frequency: 'monthly' as const,
    // What does not apply is stored as its neutral value, so a payslip never reads a setting that is switched off.
    hourly_wage: hourly ? item.hourly_wage : null,
    salary_structure_id: item.salary_structure_id,
    deduct_leave_from_basic_pay: hourly ? false : item.deduct_leave_from_basic_pay,
    calculate_daily_leave_amount: hourly ? false : item.calculate_daily_leave_amount,
    deduction_for_one_leave_amount: !hourly && item.deduct_leave_from_basic_pay && !item.calculate_daily_leave_amount ? item.deduction_for_one_leave_amount : 0,
  };
});
export type ContractInput = z.infer<typeof contractSchema>;

export const employeeDefaultsQuery = z.object({ employee_id: z.coerce.number().int().positive() });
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
