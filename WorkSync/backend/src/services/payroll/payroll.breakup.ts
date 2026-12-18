import type { SalaryComponentCalcType, SalaryComponentKind } from '../../types/payroll/payroll.salaryComponent.types.js';
import { computeComponentAmount, roundMoney } from './payroll.calculation.js';

export interface BreakupComponent { name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number }

export interface BreakupLine {
  kind: 'earning' | 'deduction' | 'employer';
  source: 'basic' | 'component' | 'balancing';
  name: string;
  rule_text: string;
  amount: number;
}

/** The monthly CTC split into what is paid (basic, allowances, Special Allowance), what the employer adds inside the CTC, and what is taken from the employee. */
export interface Breakup {
  monthlyCtc: number;
  basic: number;
  /** Allowances including the balancing Special Allowance. */
  allowances: number;
  balancing: number;
  employerContributions: number;
  deductions: number;
  /** The fixed part of pay: basic + allowances (overtime is added on a payslip). */
  gross: number;
  lines: BreakupLine[];
  /** Set when the structure takes more than the CTC (the payslip is refused, the form shows it). */
  problem: string | null;
}

export const SPECIAL_ALLOWANCE = 'Special Allowance';

const ruleText = (calcType: SalaryComponentCalcType, value: number) =>
  calcType === 'fixed' ? 'Fixed amount' : `${value}% of ${calcType === 'percent_of_ctc' ? 'monthly CTC' : 'basic'}`;

/**
 * Monthly CTC = Annual ÷ 12. Basic is the structure's share of it, allowances and employer contributions follow their own rule (fixed, % of basic, % of CTC) and the
 * Special Allowance is whatever is left, so paid (basic + allowances + Special Allowance) + employer contributions is always exactly the monthly CTC.
 * Pure: numbers in, lines out (no database), so the form preview, the contract check and the payslip can never disagree.
 */
export function computeBreakup(input: { monthlyCtc: number; basicPercent: number; components: BreakupComponent[] }): Breakup {
  const monthlyCtc = roundMoney(input.monthlyCtc);
  const basic = roundMoney((monthlyCtc * input.basicPercent) / 100);
  const lines: BreakupLine[] = [{ kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: `${input.basicPercent}% of monthly CTC`, amount: basic }];
  const amountOf = (component: BreakupComponent) => computeComponentAmount(basic, component.calc_type, component.value, monthlyCtc);
  const ofKind = (kind: SalaryComponentKind) => input.components.filter((component) => component.kind === kind);
  const push = (kind: BreakupLine['kind'], component: BreakupComponent) => lines.push({ kind, source: 'component', name: component.name, rule_text: ruleText(component.calc_type, component.value), amount: amountOf(component) });

  ofKind('allowance').forEach((component) => push('earning', component));
  const allowances = roundMoney(lines.filter((line) => line.source === 'component').reduce((total, line) => total + line.amount, 0));
  ofKind('employer_contribution').forEach((component) => push('employer', component));
  const employer = roundMoney(lines.filter((line) => line.kind === 'employer').reduce((total, line) => total + line.amount, 0));

  const rest = roundMoney(monthlyCtc - basic - allowances - employer);
  const balancing = Math.max(0, rest);
  const problem = rest < 0
    ? `The basic, allowances and employer contributions add up to ${roundMoney(monthlyCtc - rest)}, which is ${roundMoney(-rest)} more than the monthly CTC of ${monthlyCtc}. Lower a percent or amount in the salary structure, or raise the CTC.`
    : null;
  lines.splice(1 + ofKind('allowance').length, 0, { kind: 'earning', source: 'balancing', name: SPECIAL_ALLOWANCE, rule_text: 'Monthly CTC − basic − allowances − employer contributions', amount: balancing });
  ofKind('deduction').forEach((component) => push('deduction', component));

  const deductions = roundMoney(lines.filter((line) => line.kind === 'deduction').reduce((total, line) => total + line.amount, 0));
  return { monthlyCtc, basic, allowances: roundMoney(allowances + balancing), balancing, employerContributions: employer, deductions, gross: roundMoney(basic + allowances + balancing), lines, problem };
}

/** A structure's share of the CTC that its percent rules take, so a form can refuse a structure that can never fit (fixed amounts depend on the CTC and are checked per contract). */
export function percentShareOfCtc(basicPercent: number, components: BreakupComponent[]): number {
  const paidOrEmployer = components.filter((component) => component.kind !== 'deduction');
  const ofBasic = paidOrEmployer.filter((component) => component.calc_type === 'percent_of_basic').reduce((total, component) => total + component.value, 0);
  const ofCtc = paidOrEmployer.filter((component) => component.calc_type === 'percent_of_ctc').reduce((total, component) => total + component.value, 0);
  return Math.round((basicPercent + (basicPercent * ofBasic) / 100 + ofCtc) * 100) / 100;
}
