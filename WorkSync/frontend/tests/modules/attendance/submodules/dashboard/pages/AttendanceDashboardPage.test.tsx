import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDashboard } from '@/modules/attendance/submodules/dashboard/types/dashboard.types';
import AttendanceDashboardPage from '@/modules/attendance/submodules/dashboard/pages/AttendanceDashboardPage';

const state = vi.hoisted(() => ({ scope: 'own' as string | null, employeeId: 9 as number | null, asked: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ scopeOf: () => state.scope, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceDashboard', () => ({
  useAttendanceDashboard: (view: 'own' | 'team') => { state.asked(view); return { data: dashboard(view), isPending: false, isError: false }; },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts');
  return { ...actual, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div style={{ width: 400, height: 200 }}>{children}</div> };
});

const dashboard = (view: 'own' | 'team'): AttendanceDashboard => ({
  view,
  today: { date: '2026-12-09', headcount: 8, present: 6, late: 2, running: 3, not_checked_in: 2, on_leave: 1, my_leave: view === 'own' ? { leave_type: 'Annual Leave', payment: 'paid', part: 'full' } : null, late_people: [{ name: 'Zoe Anderson', badge_id: 'EMP0012', late_minutes: 25 }] },
  month: { from: '2026-12-01', to: '2026-12-09', days: 7, worked_minutes: 3150, late_days: 1, early_out_days: 0, short_days: 0, approved_overtime_minutes: 90, full_days: 5, half_days: 1, absent_days: 1 },
  trend: [{ date: '2026-12-08', present: 6, late: 2, worked_minutes: 3000 }],
  pending: { attendance_requests: 4, overtime_requests: 1, to_validate: 5 },
});
const setup = () => render(<MemoryRouter><AttendanceDashboardPage /></MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.scope = 'own'; state.employeeId = 9; });

describe('Attendance dashboard, by role', () => {
  it('an employee sees only their own month: no tabs and no team numbers', () => {
    setup();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Days Worked')).toBeInTheDocument();
    expect(screen.getByText('52:30')).toBeInTheDocument();
    expect(screen.queryByText('Present Today')).not.toBeInTheDocument();
    expect(state.asked).toHaveBeenCalledWith('own');
  });

  it('a manager gets My Attendance and Team Attendance tabs and the team’s numbers', async () => {
    state.scope = 'direct_reports';
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendance', 'Team Attendance']);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Attendance' }));
    expect(screen.getByText('6 / 8')).toBeInTheDocument();
    expect(screen.getByText('Pending Days')).toBeInTheDocument();
    expect(screen.getByText('Zoe Anderson', { exact: false })).toBeInTheDocument();
    expect(state.asked).toHaveBeenCalledWith('team');
  });

  it('Super Admin (no employee record) sees the company’s numbers without tabs', () => {
    state.scope = 'all';
    state.employeeId = null;
    setup();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Present Today')).toBeInTheDocument();
    expect(state.asked).toHaveBeenCalledWith('team');
  });

  it('shows who is on leave: the team’s count, and my own leave today', async () => {
    state.scope = 'direct_reports';
    setup();
    expect(screen.getByRole('status')).toHaveTextContent('You are on approved leave today: Annual Leave');
    await userEvent.click(screen.getByRole('tab', { name: 'Team Attendance' }));
    expect(screen.getByText('On Leave Today')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
