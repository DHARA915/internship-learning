import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceRequest } from '@/modules/attendance/submodules/requests/types/request.types';
import AttendanceRequestsPage from '@/modules/attendance/submodules/requests/pages/AttendanceRequestsPage';

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, employeeId: 9 as number | null, list: vi.fn(), decide: vi.fn(), bulk: vi.fn(), remove: vi.fn(),
  can: { edit: false, delete: false, approve: false, reject: false }, status: 'requested' as string, total: 1,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({
    can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId,
    isSelf: (id: number) => id === state.employeeId, reaches: (key: string, id: number) => (state.grants[key] ?? null) !== null && (state.grants[key] !== 'own' || id === state.employeeId),
  }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceRequests', () => ({
  useShiftOn: () => ({ data: { shift: null }, isPending: false }),
  useAttendanceRequests: (params: unknown, enabled = true) => { if (enabled && (params as { per_page: number }).per_page !== 1) state.list(params); return { data: enabled ? { data: [request()], total: state.total, page: 1, per_page: 20, counts: { requested: 1 } } : undefined, isPending: false, isError: false }; },
  useAttendanceRequestMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false },
    decide: { mutate: state.decide, isPending: false }, bulk: { mutate: state.bulk, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({ useAttendances: () => ({ data: undefined }), useAttendanceDay: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const request = (patch: Partial<AttendanceRequest> = {}): AttendanceRequest => ({
  id: 7, employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, kind: 'overtime', attendance_date: '2026-12-08', shift: 'Regular Shift', activity_id: null,
  check_in_date: null, check_in_time: null, check_out_date: null, check_out_time: null, current_in: '09:00', current_out: '18:00', pending_reasons: [], overtime_minutes: 90, worked_minutes: 600, day_overtime_minutes: 120, description: 'Release night',
  status: state.status as AttendanceRequest['status'], decided_by: null, decided_at: null, decision_reason: null, created_at: '2026-12-09T08:00:00Z', can: state.can, ...patch,
});
const setup = (profileOf?: number) => render(<MemoryRouter><AttendanceRequestsPage employeeId={profileOf} /></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); state.employeeId = 9; state.can = { edit: false, delete: false, approve: false, reject: false }; state.status = 'requested'; state.total = 1; });

describe('Attendance Requests page, by role', () => {
  it('an employee has only My Requests, can create, and edits / deletes what the server allows', async () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own', 'attendance.request.edit': 'own', 'attendance.request.delete': 'own' };
    state.can = { edit: true, delete: true, approve: false, reject: false };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Attendance Requests', 'Overtime Requests']);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own', kind: 'attendance,confirmation' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('the Overtime Requests tab asks for the overtime list, with its own columns and Create', async () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own' };
    setup();
    expect(screen.getByText('Asked (In → Out)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Overtime Requests' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own', kind: 'overtime' }));
    expect(screen.getByText('Overtime Asked')).toBeInTheDocument();
    expect(screen.queryByText('Asked (In → Out)')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('dialog', { name: 'Overtime Request' })).toBeInTheDocument();
  });

  it('a decided request has no edit or delete for the employee', () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own' };
    state.status = 'approved';
    setup();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('a manager gets My Requests and Requests to Decide; approving asks first, rejecting asks for a reason', async () => {
    state.grants = { 'attendance.request.view': 'direct_reports', 'attendance.request.create': 'own', 'attendance.request.approve': 'direct_reports', 'attendance.attendance.approve_ot': 'direct_reports' };
    state.can = { edit: false, delete: false, approve: true, reject: true };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Attendance Requests1', 'Overtime Requests1', 'My Requests', 'Requests to Decide1']);
    await userEvent.click(screen.getByRole('tab', { name: /Requests to Decide/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', kind: 'attendance,confirmation' }));

    // Approve and Reject are row actions, like the other request lists; the details window has them too.
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(state.decide).not.toHaveBeenCalled();
    expect(screen.getByText(/Are you sure you want to approve this/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Approve' }));
    expect(state.decide).toHaveBeenCalledWith({ id: 7, decision: 'approve' }, expect.anything());
  });

  it('rejecting needs a reason before anything is sent', async () => {
    state.grants = { 'attendance.request.view': 'all', 'attendance.request.approve': 'all' };
    state.employeeId = null;
    state.can = { edit: false, delete: false, approve: true, reject: true };
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Reject' }).at(-1)!);
    expect(screen.getByText('Reason is required')).toBeInTheDocument();
    expect(state.decide).not.toHaveBeenCalled();
    expect(screen.getByText(/Are you sure you want to reject this request/)).toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox', { name: /Reject Reason/ }), 'Not worked');
    await userEvent.click(screen.getAllByRole('button', { name: 'Reject' }).at(-1)!);
    expect(state.decide).toHaveBeenCalledWith({ id: 7, decision: 'reject', reason: 'Not worked' }, expect.anything());
  });

  it('an approver without the overtime approval decides corrections only: no "Requests to Decide" on the Overtime tab', async () => {
    state.grants = { 'attendance.request.view': 'direct_reports', 'attendance.request.create': 'own', 'attendance.request.approve': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Attendance Requests1', 'Overtime Requests', 'My Requests', 'Requests to Decide1']);
    await userEvent.click(screen.getByRole('tab', { name: 'Overtime Requests' }));
    expect(screen.queryByRole('tab', { name: /Requests to Decide/ })).not.toBeInTheDocument();
  });

  it('Super Admin (no employee record) decides everyone’s in one list: no tabs, no Create', () => {
    state.grants = { 'attendance.request.view': 'all', 'attendance.request.approve': 'all', 'attendance.request.create': 'all', 'attendance.attendance.approve_ot': 'all' };
    state.employeeId = null;
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Attendance Requests1', 'Overtime Requests1']);
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(state.list).toHaveBeenCalledWith(expect.objectContaining({ view: 'team', kind: 'attendance,confirmation' }));
  });

  it('the status buttons filter the list and clear again', async () => {
    state.grants = { 'attendance.request.view': 'own' };
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'approved' }));
    await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.not.objectContaining({ status: 'approved' }));
  });

  it('the Attendance Requests tab shows time changes and confirmations with a clear Type, the current and asked times, and why the day is Pending', () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own' };
    setup();
    for (const header of ['Type', 'Now (In → Out)', 'Asked (In → Out)', 'Why Pending', 'Reason']) expect(screen.getByText(header)).toBeInTheDocument();
  });

  it('Create opens the right dialog for the tab: "Ask About This Day" on Attendance Requests, "Overtime Request" on Overtime Requests', async () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own' };
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('dialog', { name: 'Ask About This Day' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('tab', { name: 'Overtime Requests' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('dialog', { name: 'Overtime Request' })).toBeInTheDocument();
  });

  it('a manager can approve confirmations and time changes without the overtime approval; the Overtime tab then has no Requests to Decide', async () => {
    state.grants = { 'attendance.request.view': 'direct_reports', 'attendance.request.create': 'own', 'attendance.request.approve': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    state.can = { edit: false, delete: false, approve: true, reject: true };
    setup();
    expect(screen.getByRole('tab', { name: /Requests to Decide/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Overtime Requests' }));
    expect(screen.queryByRole('tab', { name: /Requests to Decide/ })).not.toBeInTheDocument();
  });
});

describe('Attendance Requests inside an employee profile', () => {
  it('on someone else’s profile it lists only that employee’s requests to decide: no header, no Create, no My Requests', () => {
    state.grants = { 'attendance.request.view': 'direct_reports', 'attendance.request.create': 'own', 'attendance.request.approve': 'direct_reports', 'attendance.attendance.approve_ot': 'direct_reports' };
    state.can = { edit: false, delete: false, approve: true, reject: true };
    setup(3);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', employee_id: '3' }));
    expect(screen.queryByRole('heading', { name: 'Attendance Requests' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /My Requests/ })).not.toBeInTheDocument();
  });

  it('on your own profile it works exactly like the page: My Requests and Create', () => {
    state.grants = { 'attendance.request.view': 'own', 'attendance.request.create': 'own' };
    setup(9);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  });
});
