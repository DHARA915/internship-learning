import { describe, expect, it } from 'vitest';
import { contractFormSchema, contractFormSchemaFor, emptyContractForm, type ContractFormValues } from '@/modules/payroll/submodules/contracts/schemas/contract.schema';

const valid = (): ContractFormValues => ({
  ...emptyContractForm(), contract_name: 'Daniel — 2024', employee_id: '3', annual_basic: '156000', salary_structure_id: '2',
});
const problems = (values: ContractFormValues) => {
  const result = contractFormSchema.safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('contract form rules (mirror the server)', () => {
  it('accepts a complete contract', () => expect(problems(valid())).toEqual({}));

  it('has no department, job position, shift or work type: they are the employee\'s and shown read-only', () => {
    expect(Object.keys(emptyContractForm())).not.toEqual(expect.arrayContaining(['department_id']));
    expect(Object.keys(emptyContractForm())).not.toEqual(expect.arrayContaining(['job_position_id']));
    expect(Object.keys(emptyContractForm())).not.toEqual(expect.arrayContaining(['shift_id']));
    expect(Object.keys(emptyContractForm())).not.toEqual(expect.arrayContaining(['work_type_id']));
  });

  it('checks the annual basic salary: more than 0, two decimals, not huge', () => {
    expect(problems({ ...valid(), annual_basic: '0' }).annual_basic).toMatch(/more than 0/);
    expect(problems({ ...valid(), annual_basic: '10.123' }).annual_basic).toMatch(/valid amount/);
    expect(problems({ ...valid(), annual_basic: '-5' }).annual_basic).toBeDefined();
    expect(problems({ ...valid(), annual_basic: '99999999999' }).annual_basic).toBeDefined();
  });

  it('needs an end date once expired or terminated, and not before the start', () => {
    expect(problems({ ...valid(), contract_status: 'expired' }).contract_end_date).toMatch(/needs an end date/);
    expect(problems({ ...valid(), contract_start_date: '2026-05-01', contract_end_date: '2026-04-30' }).contract_end_date).toMatch(/before the start/);
  });

  it('an hourly contract needs the hourly wage, not an annual basic salary or a structure', () => {
    expect(problems({ ...valid(), wage_type: 'hourly', annual_basic: '', salary_structure_id: '' }).hourly_wage).toBeDefined();
    expect(problems({ ...valid(), wage_type: 'hourly', annual_basic: '', hourly_wage: '0' }).hourly_wage).toMatch(/more than 0/);
    expect(problems({ ...valid(), wage_type: 'hourly', annual_basic: '', salary_structure_id: '', hourly_wage: '25', daily_leave_amount_base: 'gross_pay' })).toEqual({});
  });

  it('a monthly contract needs the annual basic salary and a salary structure', () => {
    expect(problems({ ...valid(), annual_basic: '' }).annual_basic).toBe('Enter the annual basic salary');
    expect(problems({ ...valid(), salary_structure_id: '' }).salary_structure_id).toMatch(/Choose the salary structure/);
  });

  it('a fixed day amount of leave is checked against the monthly basic salary', () => {
    expect(problems({ ...valid(), daily_leave_amount_base: 'gross_pay' })).toEqual({});
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '0' }).deduction_for_one_leave_amount).toBeDefined();
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '14000' }).deduction_for_one_leave_amount).toMatch(/more than the monthly basic salary/);
    expect(problems({ ...valid(), calculate_daily_leave_amount: false, deduction_for_one_leave_amount: '500' })).toEqual({});
  });

  it('a contract may start and end on any day, and no end renews every month', () => {
    expect(problems({ ...valid(), contract_start_date: '2026-12-09', contract_end_date: '2027-02-12' })).toEqual({});
    expect(problems({ ...valid(), contract_start_date: '2026-05-15', contract_end_date: '' })).toEqual({});
    expect(problems({ ...valid(), contract_start_date: '2028-02-01', contract_end_date: '2028-02-29' })).toEqual({}); // leap year
    expect(problems({ ...valid(), contract_start_date: '2026-12-09', contract_end_date: '2026-12-08' }).contract_end_date).toMatch(/cannot be before the start date/);
  });

  it('starts on the joining date or later when the joining date is known', () => {
    const check = (start: string, joining: string | null) => {
      const result = contractFormSchemaFor(joining).safeParse({ ...valid(), contract_start_date: start });
      return result.success ? null : result.error.issues[0]?.message;
    };
    expect(check('2026-12-01', '2026-12-09')).toBe("The contract can't start before the employee joined on 2026-12-09. Start it on 2026-12-09 or later.");
    expect(check('2026-12-09', '2026-12-09')).toBeNull();
    expect(check('2026-12-20', '2026-12-09')).toBeNull();
    expect(check('2020-01-01', null)).toBeNull();
  });
});
