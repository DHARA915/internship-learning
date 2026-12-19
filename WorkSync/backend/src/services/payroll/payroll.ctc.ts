import type { BreakupComponent, BreakupLine } from './payroll.breakup.js';
import { computeBreakup } from './payroll.breakup.js';
import { roundMoney } from './payroll.calculation.js';

export interface EmployerRates { employerPfPercent: number; gratuityPercent: number }

export interface YearlyInput {
  /** The contract's monthly basic. */
  monthlyBasic: number;
  components: BreakupComponent[];
  /** Whole months the contract covers; null for a contract with no end date (it renews every month). */
  months: number | null;
  /** The contract's flag: are the company's PF and gratuity counted in the CTC? */
  employerContributions: boolean;
  rates: EmployerRates;
}

export interface EmployerLine { name: string; rule_text: string; amount: number }

export interface YearlyCtc {
  basic: number;
  allowances: number;
  deductions: number;
  gross: number;
  /** Take-home: gross − the employee's deductions. The employer flag never changes it. */
  net: number;
  /** The fixed pay lines (basic, allowances, deductions) the payslip shows. */
  lines: BreakupLine[];
  /** What the company pays on top (PF, gratuity): empty when the flag is off or both rates are 0. */
  employerLines: EmployerLine[];
  employerTotal: number;
  monthlyCtc: number;
  /** A rate, not what a short contract pays: monthly CTC × 12. */
  annualisedCtc: number;
  /** Monthly CTC × the months of the contract (null while the contract has no end date). */
  contractTotal: number | null;
  months: number | null;
  /** Set when the pay cannot work: the deductions are more than the gross, so take-home would be negative. */
  problem: string | null;
  /** Set when the pay is legal but worth a look: basic under 50% of the monthly CTC. */
  warning: string | null;
}

const BASIC_SHARE_WARNING = 50;

/**
 * Yearly CTC from the contract's monthly basic: gross = basic + allowances; the company's PF and gratuity (basic × rate, only when the contract's flag is on) are added to get the monthly CTC;
 * annualised CTC = monthly CTC × 12 and the contract total = monthly CTC × months. Employee deductions lower net pay and never enter the CTC. Each monthly line is rounded once,
 * and the yearly and contract figures are the rounded monthly figure multiplied out, so they equal what the payslips add up to. Pure: numbers in, numbers out (no database).
 */
export function computeYearly(input: YearlyInput): YearlyCtc {
  const breakup = computeBreakup({ monthlyBasic: input.monthlyBasic, components: input.components });
  const employerLines: EmployerLine[] = [];
  if (input.employerContributions) {
    const { employerPfPercent, gratuityPercent } = input.rates;
    if (employerPfPercent > 0) employerLines.push({ name: 'Employer PF', rule_text: `${employerPfPercent}% of basic`, amount: roundMoney((breakup.basic * employerPfPercent) / 100) });
    if (gratuityPercent > 0) employerLines.push({ name: 'Gratuity', rule_text: `${gratuityPercent}% of basic`, amount: roundMoney((breakup.basic * gratuityPercent) / 100) });
  }
  const employerTotal = roundMoney(employerLines.reduce((total, line) => total + line.amount, 0));
  const monthlyCtc = roundMoney(breakup.gross + employerTotal);
  const net = roundMoney(breakup.gross - breakup.deductions);
  const problem = breakup.deductions > breakup.gross
    ? `The deductions (${breakup.deductions.toFixed(2)}) are more than the gross pay (${breakup.gross.toFixed(2)}), so take-home would be negative. Raise the basic or use a structure with smaller deductions.` : null;
  const basicShare = monthlyCtc > 0 ? (breakup.basic / monthlyCtc) * 100 : 100;
  const warning = basicShare < BASIC_SHARE_WARNING
    ? `The basic is ${roundMoney(basicShare)}% of the monthly CTC. Under ${BASIC_SHARE_WARNING}%, the labour-code wage rule may apply: check it with HR.` : null;
  return {
    basic: breakup.basic, allowances: breakup.allowances, deductions: breakup.deductions, gross: breakup.gross, net, lines: breakup.lines,
    employerLines, employerTotal, monthlyCtc, annualisedCtc: roundMoney(monthlyCtc * 12),
    contractTotal: input.months === null ? null : roundMoney(monthlyCtc * input.months), months: input.months, problem, warning,
  };
}

/** Whole calendar months from a contract's first day to its last day (a contract covers whole months); null when it has no end date. */
export function contractMonths(start: string, end: string | null): number | null {
  if (!end) return null;
  const months = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1;
  return months >= 1 ? months : null;
}
