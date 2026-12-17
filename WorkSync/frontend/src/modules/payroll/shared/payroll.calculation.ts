import type { SalaryComponentCalcType } from '../submodules/configuration/types/salaryComponent.types';

/** Money is rounded once, to 2 decimals (half up). Mirrors the server's calculation file, so a preview always equals what the server works out. */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** The amount of an allowance or deduction on a basic pay: a fixed one is its value, a percent is that share of the basic. */
export const componentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) =>
  roundMoney(calcType === 'fixed' ? value : (basic * value) / 100);

/** The basic pay the Allowance / Deduction form's example uses (the payslip example). It is only an example and is never saved. */
export const SAMPLE_BASIC = 6500;
