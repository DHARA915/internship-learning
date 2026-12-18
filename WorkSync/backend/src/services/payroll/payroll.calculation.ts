import type { SalaryComponentCalcType } from '../../types/payroll/payroll.salaryComponent.types.js';

/** Money is rounded once, to 2 decimals (half up). */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/**
 * The amount of one allowance or deduction: a fixed one is its value, a percent is that share of the month's basic pay.
 * The one function the preview and the payslip both use, so they can never disagree.
 */
export const computeComponentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) =>
  roundMoney(calcType === 'fixed' ? value : (basic * value) / 100);
