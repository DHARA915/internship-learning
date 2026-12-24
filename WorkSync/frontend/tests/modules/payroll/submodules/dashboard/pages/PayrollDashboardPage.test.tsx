import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PayrollDashboardPage from '@/modules/payroll/submodules/dashboard/pages/PayrollDashboardPage';

const state = vi.hoisted(() => ({ scope: 'own' as string | null, employeeId: 3 as number | null, grants: new Set<string>(), asked: vi.fn(), live: vi.fn(), own: {} as Record<string, unknown>, company: {} as Record<string, unknown> }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ scopeOf: () => state.scope, employeeId: state.employeeId, can: (key: string) => state.grants.has(key) }),
}));
vi.mock('@/hooks/queries/payroll/usePayrollDashboard', () => ({
  usePayrollDashboard: (view: string, month: string) => {
    state.asked(view, month);
    return { data: view === 'own' ? { view, today: '2026-12-19', own: state.own, company: null } : { view, today: '2026-12-19', own: null, company: state.company }, isPending: false, isError: false, refetch: vi.fn() };
  },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/components/common/dashboard', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  SeriesChart: () => <div>series</div>, DonutChart: () => <div>donut</div>, HorizontalBarChart: () => <div>bars</div>,
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const OWN = {
  latest: { id: 7, period_start: '2026-11-01', gross: 9400, deductions: 1766.67, net: 7633.33, status: 'paid' },
  year: { year: 2026, payslips: 1, gross: 9400, deductions: 1766.67, net: 7633.33, by_month: [{ month: 11, gross: 9400, net: 7633.33 }] },
  recent: [{ id: 7, period_start: '2026-11-01', gross: 9400, deductions: 1766.67, net: 7633.33, status: 'paid' }],
  contract: { id: 1, name: 'Hannah Kim — Standard', status: 'active', wage_type: 'monthly', start_date: '2021-09-09', end_date: null, annual_basic: 60000, hourly_wage: null },
};
const COMPANY = {
  month: '2026-11', totals: { payslips: 22, gross: 246855.54, deductions: 70962.52, net: 175893.02 }, by_status: { draft: 6, confirmed: 7, paid: 9 },
  to_generate: { count: 2, people: [{ id: 5, name: 'Leo Park', badge_id: 'EMP0005' }, { id: 6, name: 'Zoe Hall', badge_id: null }] },
  year: { year: 2026, by_month: [{ month: 11, gross: 246855.54, net: 175893.02 }] }, by_department: [{ name: 'Sales', count: 3, net: 25000 }],
  contracts: { active: 24, draft: 1, ending_soon: [{ id: 3, name: 'Fixed term', employee_name: 'Mia Chen', badge_id: 'EMP0003', end_date: '2027-01-31' }] },
};

beforeEach(() => { vi.clearAllMocks(); state.scope = 'own'; state.employeeId = 3; state.grants = new Set(); state.own = { ...OWN }; state.company = { ...COMPANY }; });

describe('Payroll → Dashboard', () => {
  it('an employee (and a reporting manager) sees only their own pay: no tabs, their latest net pay, the year and their recent payslips', () => {
    render(<PayrollDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.asked).toHaveBeenCalledWith('own', '');
    expect(screen.getByText('Latest Net Pay')).toBeInTheDocument();
    expect(screen.getAllByText('7,633.33').length).toBeGreaterThan(0);
    expect(screen.getByText('Hannah Kim — Standard')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /November 2026/ }).every((link) => link.getAttribute('href') === '/payroll/payslip/7')).toBe(true);
    expect(screen.queryByText('Company Payroll')).not.toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('payroll', ['payroll'], true);
  });

  it('HR opens on the company: the month\'s totals by status, who is still to be paid and the contracts ending soon, with My Pay as the other tab', async () => {
    state.scope = 'all';
    state.grants = new Set(['payroll.payslip.create']);
    render(<PayrollDashboardPage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Company Payroll', 'My Pay']);
    expect(state.asked).toHaveBeenCalledWith('company', '');
    expect(screen.getByText('175,893.02')).toBeInTheDocument();
    expect(screen.getByText('6 draft · 7 confirmed · 9 paid')).toBeInTheDocument();
    expect(screen.getByText('Leo Park')).toBeInTheDocument();
    expect(screen.getByText('Mia Chen')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Still To Make/ })).toHaveAttribute('href', '/payroll/generate-payslip');
    await userEvent.click(screen.getByRole('tab', { name: 'My Pay' }));
    expect(state.asked).toHaveBeenLastCalledWith('own', '');
  });

  it('someone who may not make payslips gets no link to Generate, and no contract cards without contract access', () => {
    state.scope = 'all';
    state.company = { ...COMPANY, contracts: null };
    render(<PayrollDashboardPage />);
    expect(screen.queryByRole('link', { name: /Still To Make/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Active Contracts')).not.toBeInTheDocument();
    expect(screen.queryByText('Contracts Ending Soon')).not.toBeInTheDocument();
  });

  it('the Super Admin (no employee record) sees only the company, with no My Pay tab', () => {
    state.scope = 'all';
    state.employeeId = null;
    render(<PayrollDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.asked).toHaveBeenCalledWith('company', '');
  });

  it('both monthly charts leave room for pay amounts, so the first digits are not cut off', async () => {
    state.scope = 'all';
    render(<PayrollDashboardPage />);
    expect(screen.getByText('series').parentElement).toHaveClass('[&_.recharts-surface]:overflow-visible');
    await userEvent.click(screen.getByRole('tab', { name: 'My Pay' }));
    expect(screen.getByText('series').parentElement).toHaveClass('[&_.recharts-surface]:overflow-visible');
  });

  it('the month can be changed to an earlier finished month', async () => {
    state.scope = 'all';
    render(<PayrollDashboardPage />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Month' }));
    await userEvent.click(await screen.findByRole('option', { name: 'October 2026' }));
    expect(state.asked).toHaveBeenLastCalledWith('company', '2026-10');
  });
});
