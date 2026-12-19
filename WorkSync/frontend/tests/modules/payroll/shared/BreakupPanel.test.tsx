import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BreakupPanel } from '@/modules/payroll';
import type { CtcBreakup } from '@/modules/payroll';

/** The agreed example: basic 29,166.67, HRA 40% of basic, Special Allowance 500; Employee PF 12% of basic and Professional Tax 120 come off. */
const BASE: CtcBreakup = {
  basic: 29166.67, allowances: 12166.67, deductions: 3620, gross: 41333.34, net: 37713.34,
  lines: [
    { kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract basic', amount: 29166.67 },
    { kind: 'earning', source: 'component', name: 'House Rent Allowance', rule_text: '40% of basic', amount: 11666.67 },
    { kind: 'earning', source: 'component', name: 'Special Allowance', rule_text: 'Fixed amount', amount: 500 },
    { kind: 'deduction', source: 'component', name: 'Employee PF', rule_text: '12% of basic', amount: 3500 },
    { kind: 'deduction', source: 'component', name: 'Professional Tax', rule_text: 'Fixed amount', amount: 120 },
  ],
  employer_lines: [], employer_total: 0, monthly_ctc: 41333.34, annual_ctc: 496000.08, contract_total: null, contract_months: null, problem: null, warning: null,
};
const WITH_COMPANY: CtcBreakup = {
  ...BASE, employer_total: 4902.92, monthly_ctc: 46236.26, annual_ctc: 554835.12, contract_total: 138708.78, contract_months: 3,
  employer_lines: [{ name: 'Employer PF', rule_text: '12% of basic', amount: 3500 }, { name: 'Gratuity', rule_text: '4.81% of basic', amount: 1402.92 }],
};

describe('BreakupPanel', () => {
  it('with the flag off: gross, CTC (= gross), annualised CTC and net, and no company group', () => {
    render(<BreakupPanel breakup={BASE} />);
    const panel = screen.getByRole('region', { name: 'Monthly pay' });
    expect(within(panel).getByText('Gross pay')).toBeInTheDocument();
    expect(within(panel).queryByText('Paid by the company')).not.toBeInTheDocument();
    expect(within(panel).getAllByText('41,333.34')).toHaveLength(2);
    expect(within(panel).getByText('496,000.08')).toBeInTheDocument();
    expect(within(panel).getByText('Net pay (take-home)')).toBeInTheDocument();
    expect(within(panel).getByText('37,713.34')).toBeInTheDocument();
    expect(within(panel).queryByText('Contract total')).not.toBeInTheDocument();
    expect(within(panel).queryByText(/gross × 12/)).not.toBeInTheDocument();
  });

  it('with the flag on: the company group, the CTC, the annualised CTC and the contract total for its months, and the same net', () => {
    render(<BreakupPanel breakup={WITH_COMPANY} />);
    const panel = screen.getByRole('region', { name: 'Monthly pay' });
    expect(within(panel).getByText('Paid by the company')).toBeInTheDocument();
    expect(within(panel).getByText('Employer PF')).toBeInTheDocument();
    expect(within(panel).getByText('1,402.92')).toBeInTheDocument();
    expect(within(panel).getByText('46,236.26')).toBeInTheDocument();
    expect(within(panel).getByText('554,835.12')).toBeInTheDocument();
    expect(within(panel).getByText('Contract total')).toBeInTheDocument();
    expect(within(panel).getByText('monthly CTC × 3 months')).toBeInTheDocument();
    expect(within(panel).getByText('138,708.78')).toBeInTheDocument();
    expect(within(panel).getByText('37,713.34')).toBeInTheDocument();
  });

  it('always says income tax is not included', () => {
    render(<BreakupPanel breakup={BASE} />);
    expect(screen.getByText('Income tax is not included.')).toBeInTheDocument();
  });

  it('shows the error when deductions are more than the gross, and the optional wage warning', () => {
    const { rerender } = render(<BreakupPanel breakup={{ ...BASE, problem: 'The deductions (5,000.00) are more than the gross pay (1,000.00).' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('more than the gross pay');
    rerender(<BreakupPanel breakup={{ ...BASE, warning: 'The basic is 40% of the monthly CTC.' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('40% of the monthly CTC');
  });

  it('asks for the yearly basic salary before there is a split, and says it is working while it loads', () => {
    const { rerender } = render(<BreakupPanel breakup={undefined} />);
    expect(screen.getByText('Enter the yearly basic salary to see the monthly pay.')).toBeInTheDocument();
    rerender(<BreakupPanel breakup={undefined} loading />);
    expect(screen.getByText('Working out the pay…')).toBeInTheDocument();
  });
});
