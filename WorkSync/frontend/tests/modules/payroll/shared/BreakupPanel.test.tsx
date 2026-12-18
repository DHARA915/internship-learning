import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BreakupPanel } from '@/modules/payroll';
import type { CtcBreakup } from '@/modules/payroll';

const BREAKUP: CtcBreakup = {
  basic: 25000, allowances: 11600, deductions: 3120, gross: 36600, annual_ctc: 439200,
  lines: [
    { kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract basic', amount: 25000 },
    { kind: 'earning', source: 'component', name: 'House Rent Allowance', rule_text: '40% of basic', amount: 10000 },
    { kind: 'earning', source: 'component', name: 'Conveyance', rule_text: 'Fixed amount', amount: 1600 },
    { kind: 'deduction', source: 'component', name: 'Pension Contribution', rule_text: '12% of basic', amount: 3000 },
    { kind: 'deduction', source: 'component', name: 'Payroll Tax', rule_text: 'Fixed amount', amount: 120 },
  ],
};

describe('BreakupPanel', () => {
  it('shows what is paid, the gross, the deductions, the net and the yearly CTC for information', () => {
    render(<BreakupPanel breakup={BREAKUP} />);
    const panel = screen.getByRole('region', { name: 'Monthly pay' });
    expect(within(panel).getByText('Basic Pay')).toBeInTheDocument();
    expect(within(panel).getByText('House Rent Allowance')).toBeInTheDocument();
    expect(within(panel).queryByText(/Special Allowance/)).not.toBeInTheDocument();
    expect(within(panel).getByText('36,600.00')).toBeInTheDocument();
    expect(within(panel).getByText('Net pay before loss of pay and overtime')).toBeInTheDocument();
    expect(within(panel).getByText('33,480.00')).toBeInTheDocument();
    expect(within(panel).getByText(/Yearly CTC for information: gross × 12 = 439,200\.00/)).toBeInTheDocument();
  });

  it('asks for the yearly basic salary before there is a split, and says it is working while it loads', () => {
    const { rerender } = render(<BreakupPanel breakup={undefined} />);
    expect(screen.getByText('Enter the yearly basic salary to see the monthly pay.')).toBeInTheDocument();
    rerender(<BreakupPanel breakup={undefined} loading />);
    expect(screen.getByText('Working out the pay…')).toBeInTheDocument();
  });
});
