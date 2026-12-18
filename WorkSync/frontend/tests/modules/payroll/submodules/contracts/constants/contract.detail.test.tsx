import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { contractFacts, contractHeading } from '@/modules/payroll/submodules/contracts/constants/contract.detail';
import { ContractIntro } from '@/modules/payroll/submodules/contracts/components/ContractIntro';
import type { ContractDetail } from '@/modules/payroll';

const CONTRACT = {
  id: 5, contract_name: 'Mia Chen — Standard', contract_status: 'active', contract_start_date: '2024-01-01', contract_end_date: null, wage_type: 'monthly', pay_frequency: 'monthly',
  wage: 6500, hourly_wage: null, annual_basic: 78000, salary_structure: 'Standard Employee', department: 'Sales', job_position: 'Rep', job_role: null, shift: 'Regular', work_type: 'Office',
  deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days', deduction_for_one_leave_amount: 0,
  contract_document: null, note: null, employee_id: 3, employee_name: 'Mia Chen', employee_photo_url: null, employee_job_position: 'Rep', employee_department: 'Sales',
} as unknown as ContractDetail;

const labels = (data: ContractDetail) => contractFacts(data).map((fact) => fact.label);

describe('contract details window parts', () => {
  it('lists the loss-of-pay inputs that apply: base and divisor when daily is on, the fixed amount when it is off', () => {
    expect(labels(CONTRACT)).toEqual(expect.arrayContaining(['Daily leave amount from', 'Daily leave amount divided by']));
    expect(labels(CONTRACT)).not.toContain('Deduction for one leave');
    const fixed = { ...CONTRACT, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 200 } as ContractDetail;
    expect(labels(fixed)).toContain('Deduction for one leave');
    expect(labels(fixed)).not.toContain('Daily leave amount from');
  });

  it('headings the window with the employee as a link to their profile', () => {
    const heading = contractHeading(CONTRACT);
    expect(heading.subtitle).toBe('Rep / Sales');
    render(<MemoryRouter>{heading.title}</MemoryRouter>);
    expect(screen.getByRole('link', { name: /Mia Chen/ })).toHaveAttribute('href', '/employee/employee-view/3');
  });

  it('shows status, pay and structure, and switches tabs', async () => {
    const onTab = vi.fn();
    render(<ContractIntro data={CONTRACT} tab="terms" onTab={onTab} componentCount={4} />);
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Terms' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: /Components/ }));
    expect(onTab).toHaveBeenCalledWith('components');
  });

  it('counts the structure\'s components on the tab, and shows no count while they load', () => {
    const { rerender } = render(<ContractIntro data={CONTRACT} tab="terms" onTab={vi.fn()} componentCount={4} />);
    expect(screen.getByRole('tab', { name: /Components/ })).toHaveTextContent('4');
    rerender(<ContractIntro data={CONTRACT} tab="terms" onTab={vi.fn()} componentCount={null} />);
    expect(screen.getByRole('tab', { name: /Components/ })).not.toHaveTextContent(/\d/);
  });
});
