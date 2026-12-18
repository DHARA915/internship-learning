import type { SalaryComponentCalcType, SalaryComponentKind } from '../../types/payroll/payroll.salaryComponent.types.js';
import { computeComponentAmount, roundMoney } from './payroll.calculation.js';

export interface BreakupComponent { name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number }

export interface BreakupLine {
  kind: 'earning' | 'deduction';
  source: 'basic' | 'component';
  name: string;
  rule_text: string;
  amount: number;
}

/** A month's fixed pay worked out from the basic: the basic, the structure's allowances and its deductions. */
export interface Breakup {
  basic: number;
  allowances: number;
  deductions: number;
  /** The fixed part of pay: basic + allowances (overtime is added on a payslip). */
  gross: number;
  /** Information only: the yearly cost the fixed pay comes to (gross × 12). It is never an input. */
  annualCtc: number;
  lines: BreakupLine[];
}

const ruleText = (calcType: SalaryComponentCalcType, value: number) => (calcType === 'fixed' ? 'Fixed amount' : `${value}% of basic`);

/**
 * Pay is counted from the basic up: gross = basic + allowances, every allowance and deduction comes from a component of the structure (fixed or % of basic),
 * and the CTC is only shown as the yearly gross. Pure: numbers in, lines out (no database), so the form preview and the payslip can never disagree.
 */
export function computeBreakup(input: { monthlyBasic: number; components: BreakupComponent[] }): Breakup {
  const basic = roundMoney(input.monthlyBasic);
  const lines: BreakupLine[] = [{ kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract basic', amount: basic }];
  const addAll = (kind: SalaryComponentKind, lineKind: BreakupLine['kind']) => input.components.filter((component) => component.kind === kind).forEach((component) => {
    lines.push({ kind: lineKind, source: 'component', name: component.name, rule_text: ruleText(component.calc_type, component.value), amount: computeComponentAmount(basic, component.calc_type, component.value) });
  });
  addAll('allowance', 'earning');
  addAll('deduction', 'deduction');

  const total = (kind: BreakupLine['kind'], source?: BreakupLine['source']) => roundMoney(lines.filter((line) => line.kind === kind && (!source || line.source === source)).reduce((sum, line) => sum + line.amount, 0));
  const gross = total('earning');
  return { basic, allowances: total('earning', 'component'), deductions: total('deduction'), gross, annualCtc: roundMoney(gross * 12), lines };
}
