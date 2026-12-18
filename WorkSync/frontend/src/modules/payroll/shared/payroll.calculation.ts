import type { SalaryComponentCalcType } from '../submodules/configuration/types/salaryComponent.types';

/** Money is rounded once, to 2 decimals (half up). Mirrors the server's calculation file, so a preview always equals what the server works out. */
export const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** The amount of a component: a fixed one is its value, a percent is that share of the basic pay. */
export const componentAmount = (basic: number, calcType: SalaryComponentCalcType, value: number) => (calcType === 'fixed' ? roundMoney(value) : roundMoney((basic * value) / 100));

/** The basic pay the Allowance form's example uses. It is only an example and is never saved. */
export const SAMPLE_BASIC = 6500;
