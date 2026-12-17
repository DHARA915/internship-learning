import type { SalaryComponentCalcType } from '../submodules/configuration/types/salaryComponent.types';

/** Money as 1,234.50: always 2 decimals. */
export const formatMoney = (amount: number) => new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

/** The amount of an allowance or deduction on a basic pay: a fixed one is its value, a percent is that share of the basic (rounded to 2 decimals, the same rule as the server's `computeComponentAmount`). */
export const componentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) =>
  Math.round(((calcType === 'fixed' ? value : (basic * value) / 100) + Number.EPSILON) * 100) / 100;

/** "40% of basic" or "300.00": how a component's value reads in a list. */
export const describeValue = (calcType: SalaryComponentCalcType, value: number) => (calcType === 'fixed' ? formatMoney(value) : `${value}% of basic`);
