import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetDashboardPage from '@/modules/assets/submodules/dashboard/pages/AssetDashboardPage';

const state = vi.hoisted(() => ({ scope: 'own' as string | null, employeeId: 3 as number | null, views: vi.fn(), live: vi.fn(), data: {} as Record<string, unknown> }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ scopeOf: () => state.scope, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/assets/useAssetDashboard', () => ({
  useAssetDashboard: (view: string) => { state.views(view); return { data: { ...state.data, view }, isPending: false, isError: false, refetch: vi.fn() }; },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/components/common/dashboard', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  SeriesChart: () => <div>series</div>, DonutChart: () => <div>donut</div>,
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const BASE = {
  today: '2026-12-11', headcount: 4, holding: { units: 3, people: 2 }, requests: { requested: 2, approved: 3, rejected: 1 }, pending_returns: 1, waiting_requests: 2,
  year: { year: 2026, handovers: 3, by_month: [{ month: 12, count: 3 }] }, by_category: [{ name: 'Laptop', count: 3 }],
  held: [{ employee_name: 'Hannah Kim', badge_id: 'EMP0009', asset_name: 'Dell Latitude 5440', serial_no: 'LAP-001', assigned_at: '2026-12-01' }],
  recent_returns: [], stock: { total: 40, available: 30, allocated: 8, damaged: 1, lost: 1 },
};

beforeEach(() => { vi.clearAllMocks(); state.scope = 'own'; state.employeeId = 3; state.data = { ...BASE }; });

describe('Assets → Dashboard', () => {
  it('an employee sees only their own tab and cards, and follows the assets live topic', () => {
    render(<AssetDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Assets With Me', { selector: 'p, span, div' })).toBeInTheDocument();
    expect(screen.getByText('Requests Confirmed')).toBeInTheDocument();
    expect(state.views).toHaveBeenCalledWith('own');
    expect(state.live).toHaveBeenCalledWith('assets', ['assets']);
  });

  it('a manager gets My Assets and Team Assets tabs, and the team tab shows who holds what', async () => {
    state.scope = 'direct_reports';
    state.data = { ...BASE, stock: null, waiting_requests: null, pending_returns: null };
    render(<AssetDashboardPage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Assets', 'Team Assets']);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Assets' }));
    expect(state.views).toHaveBeenLastCalledWith('team');
    expect(screen.getByText('Hannah Kim')).toBeInTheDocument();
    expect(screen.queryByText('Available in Stock')).not.toBeInTheDocument();
    expect(screen.queryByText('Requests Waiting')).not.toBeInTheDocument();
  });

  it('HR sees the stock and the waiting requests and returns on the team tab', async () => {
    state.scope = 'all';
    render(<AssetDashboardPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Assets' }));
    expect(screen.getByText('Available in Stock')).toBeInTheDocument();
    expect(screen.getByText('Requests Waiting')).toBeInTheDocument();
    expect(screen.getByText('Returns Waiting')).toBeInTheDocument();
  });

  it('the Super Admin (no employee record) sees only the team tab', () => {
    state.scope = 'all';
    state.employeeId = null;
    render(<AssetDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.views).toHaveBeenCalledWith('team');
  });
});
