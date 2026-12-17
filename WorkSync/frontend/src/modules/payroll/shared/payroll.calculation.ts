import type { SalaryComponentCalcType, SalaryComponentKind } from '../submodules/configuration/types/salaryComponent.types';

/** Money is rounded once, to 2 decimals (half up). Mirrors the server's `payroll.calculation.ts`, so a preview always equals what the server works out. */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** The amount of an allowance or deduction on a basic pay: a fixed one is its value, a percent is that share of the basic. */
export const componentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) =>
  roundMoney(calcType === 'fixed' ? value : (basic * value) / 100);

/** The basic pay a structure is shown on (the payslip example), the same number the server uses. */
export const SAMPLE_BASIC = 6500;

/** Gross pay (basic + allowances), total deductions and what is left before loss of pay, from lines whose amounts are worked out. */
export function summarizeLines(basic: number, lines: { kind: SalaryComponentKind; amount: number }[]) {
  const allowances = roundMoney(lines.filter((line) => line.kind === 'allowance').reduce((sum, line) => sum + line.amount, 0));
  const deductions = roundMoney(lines.filter((line) => line.kind === 'deduction').reduce((sum, line) => sum + line.amount, 0));
  return { allowances, gross: roundMoney(basic + allowances), deductions, net: roundMoney(basic + allowances - deductions) };
}
