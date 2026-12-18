import type { SalaryComponentCalcType } from '../submodules/configuration/types/salaryComponent.types';

/** Money is rounded once, to 2 decimals (half up). Mirrors the server's calculation file, so a preview always equals what the server works out. */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** The amount of a component: a fixed one is its value, a percent is that share of the basic pay or of the monthly CTC. */
export const componentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number, monthlyCtc = 0) => {
  if (calcType === 'fixed') return roundMoney(value);
  return roundMoney(((calcType === 'percent_of_ctc' ? monthlyCtc : basic) * value) / 100);
};

/** The basic pay and monthly CTC the Allowance form's example uses. They are only an example and are never saved. */
export const SAMPLE_BASIC = 6500;
export const SAMPLE_MONTHLY_CTC = 13000;
