import { describe, expect, it } from 'vitest';
import { contractFormSchema, emptyContractForm, type ContractFormValues } from '@/modules/payroll/submodules/contracts/schemas/contract.schema';

const valid = (): ContractFormValues => ({
  ...emptyContractForm(), contract_name: 'Daniel — 2024', employee_id: '3', annual_ctc: '156000', salary_structure_id: '2', department_id: '1', job_position_id: '2', shift_id: '3', work_type_id: '4',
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

  it('checks the annual CTC: more than 0, two decimals, not huge', () => {
    expect(problems({ ...valid(), annual_ctc: '0' }).annual_ctc).toMatch(/more than 0/);
    expect(problems({ ...valid(), annual_ctc: '10.123' }).annual_ctc).toMatch(/valid amount/);
    expect(problems({ ...valid(), annual_ctc: '-5' }).annual_ctc).toBeDefined();
    expect(problems({ ...valid(), annual_ctc: '99999999999' }).annual_ctc).toBeDefined();
  });

  it('needs an end date once expired or terminated, and not before the start', () => {
    expect(problems({ ...valid(), contract_status: 'expired' }).contract_end_date).toMatch(/needs an end date/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-04-30' }).contract_end_date).toMatch(/before the start/);
  });

  it('an hourly contract needs the hourly wage, not an annual CTC or a structure', () => {
    expect(problems({ ...valid(), wage_type: 'hourly', annual_ctc: '', salary_structure_id: '' }).hourly_wage).toBeDefined();
    expect(problems({ ...valid(), wage_type: 'hourly', annual_ctc: '', hourly_wage: '0' }).hourly_wage).toMatch(/more than 0/);
    expect(problems({ ...valid(), wage_type: 'hourly', annual_ctc: '', salary_structure_id: '', hourly_wage: '25', daily_leave_amount_base: 'monthly_ctc' })).toEqual({});
  });

  it('a monthly contract needs the annual CTC and a salary structure that splits it', () => {
    expect(problems({ ...valid(), annual_ctc: '' }).annual_ctc).toBe('Enter the annual CTC');
    expect(problems({ ...valid(), salary_structure_id: '' }).salary_structure_id).toMatch(/Choose the salary structure/);
  });

  it('loss of pay can always be worked from the monthly CTC; a fixed day amount is checked against it', () => {
    expect(problems({ ...valid(), daily_leave_amount_base: 'monthly_ctc' })).toEqual({});
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '0' }).deduction_for_one_leave_amount).toBeDefined();
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '14000' }).deduction_for_one_leave_amount).toMatch(/more than the monthly CTC/);
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '500' })).toEqual({});
  });

  it('contracts cover whole months: the start is the 1st, an end is a month\'s last day, no end renews every month', () => {
    expect(problems({ ...valid(), contract_start_date: '2026-05-15' }).contract_start_date).toMatch(/1st of a month/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-07-30' }).contract_end_date).toMatch(/last day of a month/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-07-31' })).toEqual({});
    expect(problems({ ...valid(), contract_start_date: '2028-02-01', contract_end_date: '2028-02-29' })).toEqual({}); // leap year
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '' })).toEqual({});
  });
});
