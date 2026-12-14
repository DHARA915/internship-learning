import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDay } from '@/modules/attendance/submodules/attendances/types/attendance.types';
import AttendancesPage from '@/modules/attendance/submodules/attendances/pages/AttendancesPage';

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  employeeId: 9 as number | null,
  overtime: 60,
  list: vi.fn(),
  decide: vi.fn(),
  removeRequest: vi.fn(),
  total: 1,
  confirmed: false,
  can: { edit: true, delete: true, request: false, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false },
  reasons: [] as { code: string; label: string }[],
  openRequest: null as { id: number; kind: 'attendance' | 'confirmation' } | null,
  request: null as unknown,
  openOvertime: null as { id: number } | null,
  otRequest: null as { id: number; status: 'requested' | 'approved' | 'rejected' } | null,
  leave: null as { leave_type: string; payment: 'paid' | 'unpaid'; part: 'full' | 'first_half' | 'second_half' } | null,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({
    can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId,
    isSelf: (id: number) => id === state.employeeId, reaches: (key: string, id: number) => (state.grants[key] ?? null) !== null && (state.grants[key] !== 'own' || id === state.employeeId),
  }),
}));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({
  useAttendances: (params: unknown, enabled = true) => { if (enabled && (params as { per_page: number }).per_page !== 1) state.list(params); return { data: enabled ? { data: [day()], total: state.total, page: 1, per_page: 20 } : undefined, isPending: false, isError: false }; },
  useAttendanceDay: () => ({ data: undefined, isPending: false, isError: false }),
  useAttendanceMutations: () => ({
    editSession: { mutate: vi.fn(), isPending: false }, create: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceRequests', () => ({
  useShiftOn: () => ({ data: { shift: null }, isPending: false }), useAttendanceRequest: (id: number | null) => ({ data: id === null ? undefined : state.request }),
  useAttendanceRequestMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, decide: { mutate: state.decide, isPending: false }, remove: { mutate: state.removeRequest, isPending: false } }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const day = (patch: Partial<AttendanceDay> = {}): AttendanceDay => ({
  id: 1, day_credit: 'full', employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, leave: state.leave, attendance_date: '2026-12-08', shift: { id: 1, name: 'Regular Shift', start_time: '09:00', end_time: '18:00' },
  check_in_time: '09:00:00', check_out_time: '18:00:00', worked_minutes: 540, break_minutes: 0, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, overtime_minutes: state.overtime,
  approved_overtime_minutes: 0, ot_status: 'none', clock_status: 'closed', pending_reasons: state.reasons, open_request: state.openRequest, open_overtime: state.openOvertime, overtime_request: state.otRequest, is_validated: state.confirmed, source: 'clock', notes: null, can: state.can, ...patch,
});
const setup = (profileOf?: number) => render(<MemoryRouter><AttendancesPage employeeId={profileOf} /></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); state.employeeId = 9; state.overtime = 60; state.can = { edit: true, delete: true, request: false, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false }; state.confirmed = false; state.openOvertime = null; state.otRequest = null; state.request = undefined; state.reasons = []; state.openRequest = null; state.leave = null; });

describe('Attendances page, by role', () => {
  it('an employee sees only My Attendances: no tabs, no team actions, and asks for their own view', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    setup();
    expect(screen.getByRole('heading', { name: 'My Attendances' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    // the day's credit (Full Day / Half Day / Absent) is shown for a closed day
    expect(screen.getByText('Full Day')).toBeInTheDocument();
  });

  it('a day worked while on approved leave shows the leave, with its part of the day', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    state.leave = { leave_type: 'Annual Leave', payment: 'paid', part: 'second_half' };
    setup();
    expect(screen.getByText('Annual Leave (Second Half)')).toBeInTheDocument();
  });

  it('a manager gets My Attendances and Attendances tabs and cannot create or export', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
  });

  it('there is no To Confirm tab: managers and HR get My Attendances and Attendances only', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
    expect(screen.queryByRole('tab', { name: /To Confirm/ })).not.toBeInTheDocument();
  });

  it('there is no Confirm button and no selection: a day is confirmed only by deciding the employee’s request', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Select/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByText(/A Pending day is confirmed when its employee asks/)).toBeInTheDocument();
  });

  it('an employee’s own day the server says can apply for overtime offers the overtime icon, and opens the OT form with the day', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.can = { edit: false, delete: false, request: false, review: false, review_overtime: false, request_overtime: true, edit_overtime: false, delete_overtime: false };
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Request overtime for day 2026-12-08' }));
    expect(screen.getByRole('dialog', { name: 'Overtime Request' })).toBeInTheDocument();
  });

  it('a day the server does not allow overtime for has no overtime icon', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    setup();
    expect(screen.queryByRole('button', { name: /Request overtime/ })).not.toBeInTheDocument();
  });

  it('an employee’s own Pending day offers "Ask to Confirm" (and opens the dialog with why it is Pending); no Confirm for themselves', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.can = { edit: false, delete: false, request: true, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false };
    state.reasons = [{ code: 'late', label: 'Late check-in by 00:21' }];
    setup();
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ask to confirm for day 2026-12-08' }));
    expect(screen.getByRole('dialog', { name: 'Ask About This Day' })).toBeInTheDocument();
    expect(screen.getByText('Late check-in by 00:21')).toBeInTheDocument();
  });

  it('a day with a waiting request shows "Request waiting"; the approver has green Approve and red Reject icons on the row', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.request.approve': 'direct_reports' };
    state.openRequest = { id: 7, kind: 'confirmation' };
    state.can = { edit: false, delete: false, request: false, review: true, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false };
    state.request = {
      id: 7, employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, kind: 'confirmation', attendance_date: '2026-12-08', shift: 'Regular', activity_id: null,
      check_in_date: null, check_in_time: null, check_out_date: null, check_out_time: null, overtime_minutes: 0, current_in: '09:40', current_out: '18:00', pending_reasons: [],
      worked_minutes: 500, day_overtime_minutes: 0, description: 'Traffic', status: 'requested', decided_by: null, decided_at: null, decision_reason: null, created_at: '2026-12-08T10:00:00Z',
      can: { edit: false, delete: false, approve: true, reject: true },
    };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByText('Request waiting')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ask to confirm/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject request for day 2026-12-08' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Approve request for day 2026-12-08' }));
    expect(screen.getByText(/Are you sure you want to approve this request/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Approve' }));
    expect(state.decide).toHaveBeenCalledWith({ id: 7, decision: 'approve' }, expect.anything());
  });

  it('a waiting overtime request on a day gets its own approve and reject icons for the approver', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.request.approve': 'direct_reports', 'attendance.attendance.approve_ot': 'direct_reports' };
    state.openOvertime = { id: 11 };
    state.can = { edit: false, delete: false, request: false, review: false, review_overtime: true, request_overtime: false, edit_overtime: false, delete_overtime: false };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByRole('button', { name: 'Approve overtime request for day 2026-12-08' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject overtime request for day 2026-12-08' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Approve request for day/ })).not.toBeInTheDocument();
  });


  it('the employee can edit and delete their own overtime request until it is approved', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.edit': 'own', 'attendance.request.delete': 'own' };
    state.otRequest = { id: 11, status: 'requested' };
    state.can = { edit: false, delete: false, request: false, review: false, review_overtime: false, request_overtime: false, edit_overtime: true, delete_overtime: true };
    setup();
    expect(screen.getByRole('button', { name: 'Edit overtime request for day 2026-12-08' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete overtime request for day 2026-12-08' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.removeRequest).toHaveBeenCalledWith(11, expect.anything());
  });

  it('quick filters: Request Waiting (purple) only for those who decide requests, OT Approved (blue) for everyone', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    setup();
    expect(screen.queryByRole('button', { name: /Request Waiting/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /OT Approved/ }).className).toContain('text-blue-600');
    await userEvent.click(screen.getByRole('button', { name: /OT Approved/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ ot_status: 'approved', view: 'own' }));
  });

  it('quick filters: an approver gets Request Waiting, which asks the server for the days with a waiting request', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.request.approve': 'direct_reports' };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: /^Attendances$/ }));
    const waiting = screen.getByRole('button', { name: /Request Waiting/ });
    expect(waiting.className).toContain('text-purple-600');
    await userEvent.click(waiting);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ waiting: 'true', view: 'team' }));
  });

  it('once a request has been made the day says only "Request waiting" (not Pending as well)', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.openRequest = { id: 7, kind: 'confirmation' };
    setup();
    expect(screen.getByText('Request waiting')).toBeInTheDocument();
    // the only "Pending" left on screen is the legend button above the table
    expect(screen.getAllByText('Pending')).toHaveLength(1);
  });

  it('a confirmed day has no Ask button either', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    state.confirmed = true;
    state.can = { edit: false, delete: false, request: true, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false };
    setup();
    expect(screen.queryByRole('button', { name: /Ask to confirm/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
  });

  it('HR also creates and exports', async () => {
    state.grants = {
      'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'all', 'attendance.attendance.validate': 'all', 'attendance.attendance.create': 'all', 'attendance.attendance.export': 'all',
    };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('Super Admin (no employee record) sees one list with everyone and no tabs', () => {
    state.grants = { 'attendance.my_attendance.view': 'all', 'attendance.attendance.view': 'all', 'attendance.attendance.validate': 'all' };
    state.employeeId = null;
    setup();
    expect(screen.getByRole('heading', { name: 'Attendances' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('shows the day’s numbers and hides row buttons the server did not allow', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    state.can = { edit: false, delete: false, request: false, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false };
    setup();
    expect(screen.getByText('Priya Raman (EMP0003)')).toBeInTheDocument();
    expect(screen.getAllByText('09:00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(1);
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});

describe('Attendances inside an employee profile', () => {
  it('on someone else’s profile it lists only that employee’s days (team view, employee_id), without the page header, tabs or name search', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup(3);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', employee_id: '3' }));
    expect(screen.queryByRole('heading', { name: /Attendances/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument();
  });

  it('a viewer who can only view gets the list with View only', () => {
    state.grants = { 'attendance.attendance.view': 'direct_reports' };
    state.can = { edit: false, delete: false, request: false, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false };
    setup(3);
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', employee_id: '3' }));
  });

  it('on your own profile it works exactly like the page: your days, and the team tab for a manager', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports' };
    setup(9);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    expect(state.list).not.toHaveBeenLastCalledWith(expect.objectContaining({ employee_id: expect.anything() }));
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
  });

  it('on a manager’s own profile the Team tab keeps its name search (there are many people to find)', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports' };
    setup(9);
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('someone with no reach to that employee gets no list at all', () => {
    state.grants = { 'attendance.attendance.view': 'own' };
    setup(3);
    expect(state.list).not.toHaveBeenCalledWith(expect.objectContaining({ view: 'team' }));
  });
});
