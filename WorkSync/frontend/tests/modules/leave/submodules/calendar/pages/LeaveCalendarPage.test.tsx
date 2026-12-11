import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentMonth } from '@/components/common/calendar';
import LeaveCalendarPage from '@/modules/leave/submodules/calendar/pages/LeaveCalendarPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, employeeId: 9 as number | null, month: vi.fn(), day: vi.fn(), days: [] as unknown[] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/leave/useLeaveCalendar', () => ({
  useLeaveCalendar: (params: unknown, enabled = true) => { if (enabled) state.month(params); return { data: { month: '', view: 'own', days: state.days }, isError: false }; },
  useLeaveCalendarDay: (date: string | null, params: unknown) => {
    if (date) state.day(date, params);
    return { data: date ? { date, holidays: ['Founders Day'], weekly_off: false, entries: [
      { employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, leave: { status: 'approved', leave_type: 'Annual Leave', payment: 'paid', part: 'full' } },
      { employee: { id: 4, name: 'Sam Lee', badge_id: 'EMP0004', photo_url: null }, leave: { status: 'requested', leave_type: 'Sick Leave', payment: 'paid', part: 'first_half' } },
    ] } : undefined, isPending: false, isError: false };
  },
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useScopedLookups: (permission?: string) => ({ data: permission ? { employees: [{ id: 3, name: 'Priya Raman', department_id: 1 }], departments: [{ id: 1, name: 'Sales' }] } : undefined }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const date = (dayNumber: number) => `${currentMonth()}-${String(dayNumber).padStart(2, '0')}`;
const cell = (dayNumber: number, patch: object = {}) => ({ date: date(dayNumber), on_leave: 0, waiting: 0, leave: null, holidays: [], weekly_off: false, ...patch });
beforeEach(() => {
  vi.clearAllMocks();
  state.employeeId = 9;
  state.days = [
    cell(3, { on_leave: 1, leave: { status: 'approved', leave_type: 'Annual Leave', payment: 'paid', part: 'full' } }),
    cell(4, { waiting: 1, leave: { status: 'requested', leave_type: 'Sick Leave', payment: 'paid', part: 'first_half' } }),
    cell(5, { holidays: ['Founders Day'] }),
    cell(6, { weekly_off: true }),
  ];
});

describe('Leave calendar, by role', () => {
  it('an employee sees only My Calendar: no tabs, no team filters, asking for their own view', () => {
    state.grants = { 'leave.calendar.view': 'own' };
    render(<LeaveCalendarPage />);
    expect(screen.getByRole('heading', { name: 'Leave Calendar' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Employee')).not.toBeInTheDocument();
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'own' });
  });

  it('shows my approved leave, my waiting leave and the company holidays, and totals them', () => {
    state.grants = { 'leave.calendar.view': 'own' };
    render(<LeaveCalendarPage />);
    expect(screen.getByLabelText(`${date(3)}: Annual Leave`)).toBeInTheDocument();
    expect(screen.getByLabelText(`${date(4)}: Sick Leave (First Half) · waiting`)).toBeInTheDocument();
    expect(screen.getByLabelText(`${date(5)}: Founders Day`)).toBeInTheDocument();
    expect(screen.getByTestId('calendar-totals')).toHaveTextContent('1 day of approved leave · 1 waiting for a decision · 1 holiday');
  });

  it('colours a holiday pink and a weekly off grey, apart from leave (indigo) and waiting leave (amber)', () => {
    state.grants = { 'leave.calendar.view': 'own' };
    render(<LeaveCalendarPage />);
    const toneOf = (day: number) => screen.getByLabelText(new RegExp(`^${date(day)}:`)).closest('.fc-event')?.className ?? '';
    expect(toneOf(3)).toContain('fc-tone-leave');
    expect(toneOf(4)).toContain('fc-tone-pending');
    expect(toneOf(5)).toContain('fc-tone-holiday');
    expect(toneOf(6)).toContain('fc-tone-muted');
  });

  it('a manager gets My Calendar and Team Calendar; the team view counts people per day and has Employee / Department filters', async () => {
    state.grants = { 'leave.calendar.view': 'direct_reports' };
    state.days = [cell(3, { on_leave: 2, waiting: 1 })];
    render(<LeaveCalendarPage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Calendar', 'Team Calendar']);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Calendar' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team' });
    expect(screen.getByLabelText(`${date(3)}: 2 on leave, 1 waiting`)).toBeInTheDocument();
    expect(screen.getByLabelText('Employee')).toBeInTheDocument();
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
  });

  it('Employee and Department filters exclude each other: choosing one clears the other', async () => {
    state.grants = { 'leave.calendar.view': 'direct_reports' };
    render(<LeaveCalendarPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Calendar' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Priya Raman' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team', employee_id: '3' });
    await userEvent.click(screen.getByRole('combobox', { name: /Department/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Sales' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team', department_id: '1' });
  });

  it('opening a day lists who is on leave, with the holiday, for the same view', async () => {
    state.grants = { 'leave.calendar.view': 'direct_reports' };
    render(<LeaveCalendarPage />);
    await userEvent.click(screen.getByLabelText(`${date(3)}: Annual Leave`));
    expect(screen.getByRole('dialog', { name: /^Leave · / })).toBeInTheDocument();
    expect(screen.getByText('Priya Raman')).toBeInTheDocument();
    expect(screen.getByText('Holiday: Founders Day')).toBeInTheDocument();
    expect(screen.getByText('Waiting for a decision')).toBeInTheDocument();
    expect(state.day).toHaveBeenCalledWith(date(3), { view: 'own' });
  });

  it('Super Admin (no employee record) has only the company view', () => {
    state.grants = { 'leave.calendar.view': 'all' };
    state.employeeId = null;
    render(<LeaveCalendarPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team' });
  });
});
