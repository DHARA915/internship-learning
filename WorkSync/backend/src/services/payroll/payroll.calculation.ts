import type { SalaryComponentCalcType, SalaryComponentKind } from '../../types/payroll/payroll.salaryComponent.types.js';

/** Money is rounded once, to 2 decimals (half up). */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/**
 * The amount of one allowance or deduction: a fixed one is its value, a percent is that share of the month's basic pay.
 * The one function the preview and the payslip both use, so they can never disagree.
 */
export const computeComponentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) =>
  roundMoney(calcType === 'fixed' ? value : (basic * value) / 100);

/** The basic pay a structure is shown on (the payslip example), so every structure is compared on the same number. */
export const SAMPLE_BASIC = 6500;

/** Gross pay (basic + allowances), total deductions and what is left before loss of pay, from lines whose amounts are already worked out. */
export function summarizeLines(basic: number, lines: { kind: SalaryComponentKind; amount: number }[]) {
  const allowances = roundMoney(lines.filter((line) => line.kind === 'allowance').reduce((sum, line) => sum + line.amount, 0));
  const deductions = roundMoney(lines.filter((line) => line.kind === 'deduction').reduce((sum, line) => sum + line.amount, 0));
  return { allowances, gross: roundMoney(basic + allowances), deductions, net: roundMoney(basic + allowances - deductions) };
}
