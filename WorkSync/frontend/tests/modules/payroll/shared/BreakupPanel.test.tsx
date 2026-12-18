import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BreakupPanel } from '@/modules/payroll';
import type { CtcBreakup } from '@/modules/payroll';

const BREAKUP: CtcBreakup = {
  monthly_ctc: 50000, basic: 25000, allowances: 25000, balancing: 13400, deductions: 3200, gross: 50000, problem: null,
  lines: [
    { kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: '50% of monthly CTC', amount: 25000 },
    { kind: 'earning', source: 'component', name: 'House Rent Allowance', rule_text: '40% of basic', amount: 10000 },
    { kind: 'earning', source: 'balancing', name: 'Special Allowance', rule_text: 'Monthly CTC − basic − allowances', amount: 13400 },
    { kind: 'deduction', source: 'component', name: 'Pension Contribution', rule_text: '12% of basic', amount: 3000 },
  ],
};

describe('BreakupPanel', () => {
  it('shows the monthly CTC, what is paid, the deductions and the check', () => {
    render(<BreakupPanel breakup={BREAKUP} />);
    const panel = screen.getByRole('region', { name: 'Monthly CTC split' });
    expect(within(panel).getByText('Monthly CTC')).toBeInTheDocument();
    expect(within(panel).getByText('Special Allowance')).toBeInTheDocument();
    expect(within(panel).queryByText(/Employer/)).not.toBeInTheDocument();
    expect(within(panel).getByText('Net pay before loss of pay and overtime')).toBeInTheDocument();
    expect(within(panel).getByText('46,800.00')).toBeInTheDocument();
    expect(within(panel).getByText(/Check: basic \+ allowances \+ Special Allowance 50,000\.00 = monthly CTC 50,000\.00/)).toBeInTheDocument();
  });

  it('says what is wrong when the structure takes more than the CTC, instead of the check', () => {
    render(<BreakupPanel breakup={{ ...BREAKUP, problem: 'The basic and allowances add up to more than the monthly CTC.' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('more than the monthly CTC');
    expect(screen.queryByText(/Check: gross/)).not.toBeInTheDocument();
  });

  it('asks for the CTC before there is a split, and says it is working while it loads', () => {
    const { rerender } = render(<BreakupPanel breakup={undefined} />);
    expect(screen.getByText('Enter the annual CTC to see the monthly split.')).toBeInTheDocument();
    rerender(<BreakupPanel breakup={undefined} loading />);
    expect(screen.getByText('Working out the split…')).toBeInTheDocument();
  });
});
