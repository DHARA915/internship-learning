import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AttendanceCalendarPage from '@/modules/attendance/submodules/calendar/pages/AttendanceCalendarPage';
import { currentMonth } from '@/components/common/calendar';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, employeeId: 9 as number | null, month: vi.fn(), day: vi.fn(), days: [] as unknown[] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceCalendar', () => ({
  useAttendanceCalendar: (params: unknown, enabled = true) => { if (enabled) state.month(params); return { data: { month: '', view: 'own', days: state.days }, isError: false }; },
  useAttendanceCalendarDay: (date: string | null, params: unknown) => { if (date) state.day(date, params); return { data: date ? { date, entries: [{ employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, shift: 'Regular', check_in_time: '09:00', check_out_time: '18:00', worked_minutes: 480, break_minutes: 30, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, approved_overtime_minutes: 0, day_credit: 'half' }] } : undefined, isPending: false, isError: false }; },
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useScopedLookups: (permission?: string) => ({ data: permission ? { employees: [{ id: 3, name: 'Priya Raman', department_id: 1 }], departments: [{ id: 1, name: 'Sales' }] } : undefined }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));

const day = (date: string, patch: object = {}) => ({ date, confirmed: 1, worked_minutes: 480, approved_overtime_minutes: 0, credit_days: 1, day_credit: 'full', check_in_time: '09:00', check_out_time: '18:00', on_leave: 0, leave: null, ...patch });
const thisMonthDay = (dayNumber: number) => `${currentMonth()}-${String(dayNumber).padStart(2, '0')}`;
beforeEach(() => { vi.clearAllMocks(); state.employeeId = 9; state.days = [day(thisMonthDay(3)), day(thisMonthDay(4), { worked_minutes: 600, approved_overtime_minutes: 90 })]; });

describe('Attendance calendar, by role', () => {
  it('an employee sees only My Calendar: no tabs, no team filters, asking for their own view', () => {
    state.grants = { 'attendance.calendar.view': 'own' };
    render(<AttendanceCalendarPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Employee')).not.toBeInTheDocument();
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'own' });
    expect(screen.getByText(/Only Confirmed days are shown/)).toBeInTheDocument();
  });

  it('shows the Confirmed days with their times and hours, and totals them', () => {
    state.grants = { 'attendance.calendar.view': 'own' };
    render(<AttendanceCalendarPage />);
    expect(screen.getByLabelText(`${thisMonthDay(3)}: 09:00 – 18:00, 08:00 worked · Full Day`)).toBeInTheDocument();
    expect(screen.getByLabelText(`${thisMonthDay(4)}: 09:00 – 18:00, 10:00 worked · Full Day, Overtime 01:30`)).toBeInTheDocument();
    expect(screen.getByTestId('calendar-totals')).toHaveTextContent('2 Confirmed days · 2 days counted (Full 1, Half ½) · 18:00 worked · Overtime 01:30');
    expect(screen.queryByText(/approved(?! leave)/i)).not.toBeInTheDocument();
    // a day with nothing Confirmed shows no entry
    expect(screen.queryByLabelText(new RegExp(`^${thisMonthDay(5)}:`))).not.toBeInTheDocument();
  });

  it('a Half Day is its own colour (amber) so it is seen at a glance, a full day stays green, and a legend names the colours', () => {
    state.grants = { 'attendance.calendar.view': 'own' };
    state.days = [day(thisMonthDay(3)), day(thisMonthDay(4), { worked_minutes: 338, credit_days: 0.5, day_credit: 'half' })];
    render(<AttendanceCalendarPage />);
    const cell = (dayNumber: number) => screen.getByLabelText(new RegExp(`^${thisMonthDay(dayNumber)}:`)).closest('.fc-event');
    expect(cell(3)).toHaveClass('fc-tone-confirmed');
    expect(cell(4)).toHaveClass('fc-tone-pending');
    expect(cell(4)).toHaveTextContent('Half Day');
    expect(screen.getByLabelText('Colours')).toHaveTextContent('Full DayHalf DayOn leave');
  });

  it('a manager gets My Calendar and Team Calendar; the team view shows counts per day and has Employee / Department filters', async () => {
    state.grants = { 'attendance.calendar.view': 'direct_reports' };
    state.days = [day(thisMonthDay(3), { confirmed: 5, credit_days: 4.5, worked_minutes: 2400, check_in_time: null, check_out_time: null })];
    render(<AttendanceCalendarPage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Calendar', 'Team Calendar']);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Calendar' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team' });
    expect(screen.getByLabelText(`${thisMonthDay(3)}: 5 confirmed, 40:00 worked`)).toBeInTheDocument();
    // A phone's cell is too narrow for "confirmed", so it shows "5 days" there instead.
    expect(screen.getByText('5 confirmed')).toHaveClass('max-md:hidden');
    expect(screen.getByText('5 days')).toHaveClass('md:hidden');
    expect(screen.getByLabelText('Employee')).toBeInTheDocument();
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
  });

  it('Employee and Department filters exclude each other: choosing one clears the other', async () => {
    state.grants = { 'attendance.calendar.view': 'direct_reports' };
    render(<AttendanceCalendarPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Calendar' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Priya Raman' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team', employee_id: '3' });
    await userEvent.click(screen.getByRole('combobox', { name: /Department/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Sales' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team', department_id: '1' });
  });

  it('opening a day lists who worked it, for the same view and filters', async () => {
    state.grants = { 'attendance.calendar.view': 'direct_reports' };
    render(<AttendanceCalendarPage />);
    await userEvent.click(screen.getByLabelText(`${thisMonthDay(3)}: 09:00 – 18:00, 08:00 worked · Full Day`));
    expect(screen.getByRole('dialog', { name: `Attendance · ${thisMonthDay(3)}` })).toBeInTheDocument();
    expect(screen.getByText('Priya Raman')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog', { name: `Attendance · ${thisMonthDay(3)}` })).getByText('Half Day')).toBeInTheDocument();
    expect(state.day).toHaveBeenCalledWith(thisMonthDay(3), { view: 'own' });
  });

  it('picks the month and the year from lists (no previous / next buttons) and goes back to today', async () => {
    state.grants = { 'attendance.calendar.view': 'own' };
    render(<AttendanceCalendarPage />);
    expect(screen.queryByRole('button', { name: /Previous month|Next month/ })).not.toBeInTheDocument();
    const year = String(new Date().getFullYear() - 1);
    await userEvent.click(screen.getByRole('combobox', { name: 'Year' }));
    await userEvent.click(screen.getByRole('option', { name: year }));
    expect(state.month).toHaveBeenLastCalledWith({ month: `${year}-${currentMonth().slice(5)}`, view: 'own' });
    await userEvent.click(screen.getByRole('combobox', { name: 'Month' }));
    await userEvent.click(screen.getByRole('option', { name: 'March' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: `${year}-03`, view: 'own' });
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'own' });
  });

  it('Super Admin (no employee record) has only the company view', () => {
    state.grants = { 'attendance.calendar.view': 'all' };
    state.employeeId = null;
    render(<AttendanceCalendarPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.month).toHaveBeenLastCalledWith({ month: currentMonth(), view: 'team' });
    expect(screen.getByLabelText('Employee')).toBeInTheDocument();
  });

  it('approved leave shows on the calendar: a leave-only day by name, a team day as a count', () => {
    state.grants = { 'attendance.calendar.view': 'direct_reports' };
    state.days = [day(thisMonthDay(5), { confirmed: 0, worked_minutes: 0, credit_days: 0, day_credit: null, check_in_time: null, check_out_time: null, leave: { leave_type: 'Annual Leave', payment: 'paid', part: 'first_half' } }),
      day(thisMonthDay(6), { on_leave: 3 })];
    render(<AttendanceCalendarPage />);
    expect(screen.getByLabelText(`${thisMonthDay(5)}: Annual Leave (First Half)`)).toBeInTheDocument();
    expect(screen.getByText('Only Confirmed days are shown, plus approved leave. A Pending day appears here once a manager or HR confirms it.')).toBeInTheDocument();
  });
});
