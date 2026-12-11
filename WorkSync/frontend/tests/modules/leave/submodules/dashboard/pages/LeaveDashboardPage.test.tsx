import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveDashboardPage from '@/modules/leave/submodules/dashboard/pages/LeaveDashboardPage';

const state = vi.hoisted(() => ({ scope: 'own' as string | null, employeeId: 9 as number | null, views: vi.fn() }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: () => true, scopeOf: () => state.scope, employeeId: state.employeeId }),
}));
vi.mock('recharts', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), ResponsiveContainer: ({ children }: { children: ReactElement }) => <div>{children}</div> }));

const person = { employee_name: 'Hannah Kim', badge_id: 'EMP0009', leave_type: 'Annual Leave', start_date: '2026-12-14', end_date: '2026-12-15', days: 2 };
const dashboard = (view: 'own' | 'team') => ({
  view, today: '2026-12-10', headcount: 6, on_leave_today: { count: 1, people: [{ ...person, start_date: '2026-12-10' }] }, upcoming: [person], starting_this_week: 1, waiting_requests: 2,
  year: { year: 2026, days_taken: 4, by_type: [{ name: 'Annual Leave', days: 3 }], by_month: [{ month: 3, days: 4 }] },
  balances: view === 'own' ? [{ leave_type: 'Annual Leave', total_days: 20, used_days: 3, available_days: 17 }] : [],
  holidays: [{ name: 'Christmas Day', start_date: '2026-12-25', end_date: '2026-12-25' }],
});
vi.mock('@/hooks/queries/leave/useLeaveDashboard', () => ({
  useLeaveDashboard: (view: 'own' | 'team') => { state.views(view); return { data: dashboard(view), isPending: false, isError: false, refetch: vi.fn() }; },
}));

const show = (element: ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.scope = 'own'; state.employeeId = 9; });

describe('Leave Dashboard', () => {
  it('an employee sees only their own leave: balance, waiting requests, holidays', () => {
    show(<LeaveDashboardPage />);
    expect(screen.getByRole('heading', { name: 'Leave Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Team Leave' })).not.toBeInTheDocument();
    expect(screen.getByText('Available Days')).toBeInTheDocument();
    expect(screen.getByText('Waiting for Approval')).toBeInTheDocument();
    expect(screen.getByText('Christmas Day')).toBeInTheDocument();
    expect(state.views).toHaveBeenCalledWith('own');
  });

  it('a manager has My Leave and Team Leave tabs; the team tab shows who is off today', async () => {
    state.scope = 'direct_reports';
    show(<LeaveDashboardPage />);
    expect(screen.getByRole('tab', { name: 'My Leave' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Team Leave' }));
    expect(state.views).toHaveBeenCalledWith('team');
    expect(screen.getByRole('region', { name: 'On Leave Today' })).toHaveTextContent('Hannah Kim');
    expect(screen.getByText('1 / 6')).toBeInTheDocument();
    expect(screen.getByText('Waiting for a Decision')).toBeInTheDocument();
  });

  it('Super Admin (no employee record) sees the company view only', () => {
    state.scope = 'all'; state.employeeId = null;
    show(<LeaveDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.views).toHaveBeenCalledWith('team');
  });
});
