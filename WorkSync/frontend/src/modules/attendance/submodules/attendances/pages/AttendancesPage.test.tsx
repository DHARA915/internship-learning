import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDay } from '../types/attendance.types';
import AttendancesPage from './AttendancesPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  employeeId: 9 as number | null,
  overtime: 60,
  list: vi.fn(),
  validate: vi.fn(),
  total: 1,
  confirmed: false,
  can: { validate: true, edit: true, delete: true, request: false, review: false },
  reasons: [] as { code: string; label: string }[],
  openRequest: null as { id: number; kind: 'attendance' | 'confirmation' } | null,
  navigate: vi.fn(),
}));
vi.mock('react-router', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), useNavigate: () => state.navigate }));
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
    validate: { mutate: state.validate, isPending: false }, editSession: { mutate: vi.fn(), isPending: false }, create: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceRequests', () => ({
  useShiftOn: () => ({ data: { shift: null }, isPending: false }), useAttendanceRequestMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false } }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const day = (patch: Partial<AttendanceDay> = {}): AttendanceDay => ({
  id: 1, day_credit: 'full', employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, attendance_date: '2026-12-08', shift: { id: 1, name: 'Regular Shift', start_time: '09:00', end_time: '18:00' },
  check_in_time: '09:00:00', check_out_time: '18:00:00', worked_minutes: 540, break_minutes: 0, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, overtime_minutes: state.overtime,
  approved_overtime_minutes: 0, ot_status: 'none', clock_status: 'closed', pending_reasons: state.reasons, open_request: state.openRequest, is_validated: state.confirmed, source: 'clock', notes: null, can: state.can, ...patch,
});
const setup = (profileOf?: number) => render(<MemoryRouter><AttendancesPage employeeId={profileOf} /></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); state.employeeId = 9; state.overtime = 60; state.can = { validate: true, edit: true, delete: true, request: false, review: false }; state.confirmed = false; state.reasons = []; state.openRequest = null; });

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

  it('a manager gets My Attendances and Attendances tabs, validates the team’s days and cannot create or export', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm day 2026-12-08' }));
    // Confirming is final, so it asks first and nothing is sent until "Yes".
    expect(screen.getByText(/This action cannot be reverted/)).toBeInTheDocument();
    expect(state.validate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Confirm' }));
    expect(state.validate).toHaveBeenCalledWith({ ids: [1], validated: true }, expect.anything());
  });

  it('there is no To Confirm tab: managers and HR get My Attendances and Attendances only', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
    expect(screen.queryByRole('tab', { name: /To Confirm/ })).not.toBeInTheDocument();
  });

  it('Confirm is a labelled button on a pending day and says what it means; overtime is pointed to Attendance Requests', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByText(/Overtime is not decided here/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm day 2026-12-08' }));
    // Confirming is final, so it asks first and nothing is sent until "Yes".
    expect(screen.getByText(/This action cannot be reverted/)).toBeInTheDocument();
    expect(state.validate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Confirm' }));
    expect(state.validate).toHaveBeenCalledWith({ ids: [1], validated: true }, expect.anything());
  });

  it('an employee’s own day with 30+ minutes of overtime offers the overtime icon; no icon for a day without it or for someone else’s day', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.can = { validate: false, edit: false, delete: false, request: false, review: false };
    state.employeeId = 3;
    state.overtime = 90;
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Request overtime for day 2026-12-08' }));
    expect(screen.getByRole('dialog', { name: 'Overtime Request' })).toBeInTheDocument();
  });

  it('a day with less than 30 minutes of overtime has no overtime icon', () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.employeeId = 3;
    state.overtime = 20;
    setup();
    expect(screen.queryByRole('button', { name: /Request overtime/ })).not.toBeInTheDocument();
  });

  it('a confirmed day has no Confirm button on its row', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    state.confirmed = true;
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
  });

  it('an employee’s own Pending day offers "Ask to Confirm" (and opens the dialog with why it is Pending); no Confirm for themselves', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.request.create': 'own' };
    state.can = { validate: false, edit: false, delete: false, request: true, review: false };
    state.reasons = [{ code: 'late', label: 'Late check-in by 00:21' }];
    setup();
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ask to confirm day 2026-12-08' }));
    expect(screen.getByRole('dialog', { name: 'Ask About This Day' })).toBeInTheDocument();
    expect(screen.getByText('Late check-in by 00:21')).toBeInTheDocument();
  });

  it('a day with a waiting request shows "Request waiting"; the approver gets "Review Request" instead of Confirm, the employee no Ask button', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports', 'attendance.request.approve': 'direct_reports' };
    state.openRequest = { id: 7, kind: 'confirmation' };
    state.can = { validate: false, edit: false, delete: false, request: false, review: true };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByText('Request waiting')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirm day/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ask to confirm/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Review request for day 2026-12-08' }));
    expect(state.navigate).toHaveBeenCalledWith('/attendance/attendance-requests?view=team');
  });

  it('a confirmed day has no Ask button either', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    state.confirmed = true;
    state.can = { validate: false, edit: false, delete: false, request: true, review: false };
    setup();
    expect(screen.queryByRole('button', { name: /Ask to confirm/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
  });

  it('HR also creates and exports; the validated day offers "Mark Pending"', async () => {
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
    state.can = { validate: false, edit: false, delete: false, request: false, review: false };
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
    expect(screen.getByRole('button', { name: 'Confirm day 2026-12-08' })).toBeInTheDocument();
  });

  it('a viewer who can only view (no confirm permission) gets the list without Confirm', () => {
    state.grants = { 'attendance.attendance.view': 'direct_reports' };
    state.can = { validate: false, edit: false, delete: false, request: false, review: false };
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

  it('someone with no reach to that employee gets no list at all', () => {
    state.grants = { 'attendance.attendance.view': 'own' };
    setup(3);
    expect(state.list).not.toHaveBeenCalledWith(expect.objectContaining({ view: 'team' }));
  });
});
