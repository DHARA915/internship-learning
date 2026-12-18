import { describe, expect, it } from 'vitest';
import { contractFormSchema, emptyContractForm, type ContractFormValues } from '@/modules/payroll/submodules/contracts/schemas/contract.schema';

const valid = (): ContractFormValues => ({
  ...emptyContractForm(), contract_name: 'Daniel — 2024', employee_id: '3', wage: '6500', department_id: '1', job_position_id: '2', shift_id: '3', work_type_id: '4',
});
const problems = (values: ContractFormValues) => {
  const result = contractFormSchema.safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('contract form rules (mirror the server)', () => {
  it('accepts a complete contract', () => expect(problems(valid())).toEqual({}));

  it('requires shift, work type, department and job position', () => {
    const errors = problems({ ...valid(), shift_id: '', work_type_id: '', department_id: '', job_position_id: '' });
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['shift_id', 'work_type_id', 'department_id', 'job_position_id']));
  });

  it('checks amounts: more than 0, two decimals, not huge', () => {
    expect(problems({ ...valid(), wage: '0' }).wage).toMatch(/more than 0/);
    expect(problems({ ...valid(), wage: '10.123' }).wage).toMatch(/valid amount/);
    expect(problems({ ...valid(), wage: '-5' }).wage).toBeDefined();
    expect(problems({ ...valid(), wage: '99999999999' }).wage).toBeDefined();
  });

  it('needs an end date once expired or terminated, and not before the start', () => {
    expect(problems({ ...valid(), contract_status: 'expired' }).contract_end_date).toMatch(/needs an end date/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-04-30' }).contract_end_date).toMatch(/before the start/);
  });

  it('an hourly contract needs the hourly wage, not a basic salary, and none of the monthly loss-of-pay rules', () => {
    expect(problems({ ...valid(), wage_type: 'hourly', wage: '' }).hourly_wage).toBeDefined();
    expect(problems({ ...valid(), wage_type: 'hourly', wage: '', hourly_wage: '0' }).hourly_wage).toMatch(/more than 0/);
    expect(problems({ ...valid(), wage_type: 'hourly', wage: '', hourly_wage: '25', daily_leave_amount_base: 'monthly_ctc' })).toEqual({});
  });

  it('a monthly contract needs the basic salary', () => {
    expect(problems({ ...valid(), wage: '' }).wage).toBe('This field is required');
  });

  it('loss-of-pay inputs are required only where they apply', () => {
    expect(problems({ ...valid(), daily_leave_amount_base: 'monthly_ctc' }).monthly_ctc).toMatch(/Monthly CTC/);
    expect(problems({ ...valid(), daily_leave_amount_base: 'monthly_ctc', deduct_leave_from_basic_pay: false }).monthly_ctc).toBeUndefined();
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '0' }).deduction_for_one_leave_amount).toBeDefined();
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '7000' }).deduction_for_one_leave_amount).toMatch(/more than the basic/);
    expect(problems({ ...valid(), monthly_ctc: '100' }).monthly_ctc).toMatch(/less than/);
  });

  it('contracts cover whole months: the start is the 1st, an end is a month\'s last day, no end renews every month', () => {
    expect(problems({ ...valid(), contract_start_date: '2026-05-15' }).contract_start_date).toMatch(/1st of a month/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-07-30' }).contract_end_date).toMatch(/last day of a month/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-07-31' })).toEqual({});
    expect(problems({ ...valid(), contract_start_date: '2028-02-01', contract_end_date: '2028-02-29' })).toEqual({}); // leap year
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '' })).toEqual({});
  });
});
