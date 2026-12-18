import type { SalaryComponentCalcType } from '../submodules/configuration/types/salaryComponent.types';

/** Money as 1,234.50: always 2 decimals. */
export const formatMoney = (amount: number) => new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

/** "40% of basic" or "300.00": how a component's value reads in a list. */
export const describeValue = (calcType: SalaryComponentCalcType, value: number) => (calcType === 'fixed' ? formatMoney(value) : `${value}% of ${calcType === 'percent_of_ctc' ? 'CTC' : 'basic'}`);
