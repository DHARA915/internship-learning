import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PayslipDocument } from '@/modules/payroll/submodules/payslips/components/PayslipDocument';
import type { PayslipDetail } from '@/modules/payroll';

export const PAYSLIP: PayslipDetail = {
  id: 1, employee_id: 3, employee_name: 'Mia Chen', badge_id: 'EMP0003', employee_photo_url: null, department: 'Sales', job_position: 'Rep', period_start: '2026-11-01', period_end: '2026-11-30',
  status: 'paid', paid_on: '2026-12-02', basic: 6500, gross: 9400, deductions: 900, loss_of_pay_amount: 866.67, net: 7633.33, contract_id: 9, contract_name: 'Standard', structure_name: 'Standard Employee',
  calendar_days: 30, working_days: 21, not_employed_days: 0, unpaid_leave_days: 1, absent_days: 3, loss_of_pay_days: 4, paid_days: 26, overtime_minutes: 0, allowances: 2900, overtime_amount: 0,
  monthly_ctc: 13000, employer_contributions: 1000, wage_type: 'monthly', lost_minutes: 0, worked_minutes: 0, paid_leave_minutes: 0, expected_minutes: 0, short_minutes: 0,
  generated_at: '2026-12-01T09:00:00Z', confirmed_at: null,
  can: { confirm: false, pay: false, make_draft: false, regenerate: false, delete: false, download: true },
  lines: [
    { id: 1, sort_order: 0, kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract wage', amount: 6500 },
    { id: 2, sort_order: 1, kind: 'earning', source: 'component', name: 'House Rent Allowance', rule_text: '40% of basic', amount: 2600 },
    { id: 3, sort_order: 2, kind: 'earning', source: 'component', name: 'Special Allowance', rule_text: 'Fixed amount', amount: 300 },
    { id: 4, sort_order: 3, kind: 'deduction', source: 'component', name: 'Pension Contribution', rule_text: '12% of basic', amount: 780 },
    { id: 5, sort_order: 4, kind: 'deduction', source: 'component', name: 'Payroll Tax', rule_text: 'Fixed amount', amount: 120 },
    { id: 7, sort_order: 6, kind: 'employer', source: 'component', name: 'Employer PF', rule_text: '12% of basic', amount: 780 },
    { id: 8, sort_order: 7, kind: 'employer', source: 'component', name: 'Employer Insurance', rule_text: 'Fixed amount', amount: 220 },
    { id: 6, sort_order: 5, kind: 'deduction', source: 'loss_of_pay', name: 'Loss of Pay', rule_text: '6500 basic ÷ 30 calendar days × 4 days', amount: 866.67 },
  ],
};

describe('PayslipDocument', () => {
  it('shows who, which month, the days and where the lost days came from', () => {
    render(<PayslipDocument payslip={PAYSLIP} />);
    const document = screen.getByRole('article', { name: 'Payslip for November 2026' });
    expect(within(document).getByText('Mia Chen')).toBeInTheDocument();
    expect(within(document).getByText('Paid')).toBeInTheDocument();
    expect(within(document).getByText('1 unpaid leave · 3 absent')).toBeInTheDocument();
  });

  it('lists earnings and deductions with the rule behind each amount, and the net pay', () => {
    render(<PayslipDocument payslip={PAYSLIP} />);
    const earnings = screen.getByRole('region', { name: 'Earnings' });
    expect(within(earnings).getByText('40% of basic')).toBeInTheDocument();
    expect(within(earnings).getByText('9,400.00')).toBeInTheDocument();
    const deductions = screen.getByRole('region', { name: 'Deductions' });
    expect(within(deductions).getByText('6500 basic ÷ 30 calendar days × 4 days')).toBeInTheDocument();
    expect(within(deductions).getByText('1,766.67')).toBeInTheDocument();
    expect(screen.getByLabelText('Net pay')).toHaveTextContent('7,633.33');
  });

  it('says so when a side has no lines', () => {
    render(<PayslipDocument payslip={{ ...PAYSLIP, lines: PAYSLIP.lines.filter((line) => line.kind === 'earning'), deductions: 0, loss_of_pay_amount: 0 }} />);
    expect(within(screen.getByRole('region', { name: 'Deductions' })).getByText('Nothing here this month.')).toBeInTheDocument();
  });

  it('an hourly payslip shows hours worked and hours lost instead of loss-of-pay days', () => {
    render(<PayslipDocument payslip={{ ...PAYSLIP, wage_type: 'hourly', worked_minutes: 8520, paid_leave_minutes: 480, expected_minutes: 10080, lost_minutes: 1080, short_minutes: 120, unpaid_leave_days: 1, absent_days: 1, loss_of_pay_days: 2 }} />);
    expect(screen.getByText('Hours worked')).toBeInTheDocument();
    expect(screen.getByText('150 h')).toBeInTheDocument();
    expect(screen.getByText('Hours lost')).toBeInTheDocument();
    expect(screen.getByText('18 h')).toBeInTheDocument();
    expect(screen.getByText('1 unpaid leave · 1 absent · 2 h short on days worked')).toBeInTheDocument();
    expect(screen.queryByText('Loss of pay days')).not.toBeInTheDocument();
  });

  it('shows the employer contributions apart from the net pay, with the check against the monthly CTC', () => {
    render(<PayslipDocument payslip={PAYSLIP} />);
    const employer = screen.getByRole('region', { name: 'Employer contributions' });
    expect(within(employer).getByText('Employer PF')).toBeInTheDocument();
    expect(within(employer).getByText(/Paid by the company inside the CTC, not part of the net pay\. Fixed pay 9,400\.00 \+ employer contributions 1,000\.00 = monthly CTC 13,000\.00/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Earnings' })).queryByText('Employer PF')).not.toBeInTheDocument();
  });

  it('has no employer block for an hourly payslip', () => {
    render(<PayslipDocument payslip={{ ...PAYSLIP, wage_type: 'hourly', monthly_ctc: null, employer_contributions: 0, lines: PAYSLIP.lines.filter((line) => line.kind !== 'employer') }} />);
    expect(screen.queryByRole('region', { name: 'Employer contributions' })).not.toBeInTheDocument();
  });
});
