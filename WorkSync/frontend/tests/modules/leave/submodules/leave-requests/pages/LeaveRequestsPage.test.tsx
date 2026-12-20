import type { ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveRequestsPage from '@/modules/leave/submodules/leave-requests/pages/LeaveRequestsPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  rows: [] as unknown[],
  list: vi.fn(), approve: vi.fn(), reject: vi.fn(), cancel: vi.fn(), bulk: vi.fn(),
  detail: { balance: { total_days: 20, used_days: 2, available_days: 18, waiting_days: 1 }, on_leave_too: ['Sam Lee'], policy_problem: null as string | null } as Record<string, unknown>,
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: 3, isSelf: () => false, reaches: () => true }),
}));
const result = (data: unknown) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
vi.mock('@/hooks/queries/leave/useLeaveApprovals', () => ({
  useLeaveApprovals: (params: unknown) => { state.list(params); return result({ data: state.rows, total: state.rows.length, page: 1, per_page: 20 }); },
  useLeaveApproval: () => ({ data: state.detail }),
  useLeaveApprovalMutations: () => ({
    approve: { mutate: state.approve, isPending: false }, reject: { mutate: state.reject, isPending: false },
    cancel: { mutate: state.cancel, isPending: false }, bulk: { mutate: state.bulk, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/leave/useLeaveConfiguration', () => ({ useLeaveTypes: () => ({ data: [{ id: 2, name: 'Annual Leave' }] }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: (permission?: string) => ({ data: permission ? { employees: [{ id: 3, name: 'Priya Raman' }, { id: 4, name: 'Sam Lee' }], departments: [] } : undefined }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const request = (patch: Record<string, unknown> = {}) => ({
  id: 5, start_date: '2027-03-01', end_date: '2027-03-02', start_breakdown: 'full', end_breakdown: 'full', days: 2, description: 'Family trip', attachment_url: null, attachment_name: null,
  status: 'requested', decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2027-02-20T10:00:00Z',
  employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null }, leave_type: { id: 2, name: 'Annual Leave', payment: 'paid' },
  can: { approve: true, reject: true, cancel: false }, ...patch,
});
const MANAGER = { 'leave.leave_request.view': 'direct_reports', 'leave.leave_request.approve': 'direct_reports' };
const show = (element: ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.grants = { ...MANAGER }; state.rows = [request()]; state.detail = { ...state.detail, policy_problem: null }; });

describe('Leave Requests page', () => {
  it('opens on the requests waiting for a decision', () => {
    show(<LeaveRequestsPage />);
    expect(screen.getByRole('heading', { name: 'Leave Requests' })).toBeInTheDocument();
    expect(state.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'requested' }));
    expect(screen.getByText('Hannah Kim (EMP0009)')).toBeInTheDocument();
  });

  it('the Filter window can narrow the list to one employee along with the leave type', async () => {
    render(<LeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Filter/ }));
    await userEvent.click(screen.getByRole('combobox', { name: /Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Priya Raman' }));
    await userEvent.click(screen.getByRole('button', { name: /Apply/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ employee_id: 3, status: 'requested' }));
  });

  it('approve asks first, then sends the decision', async () => {
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: "Approve Hannah Kim's request" }));
    expect(state.approve).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Approve' }));
    expect(state.approve).toHaveBeenCalledWith(5, expect.anything());
  });

  it('reject is one window: it asks "Are you sure?" and needs a reason before anything is sent', async () => {
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: "Reject Hannah Kim's request" }));
    const dialog = screen.getByRole('dialog', { name: 'Reject Request' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Reason is required')).toBeInTheDocument();
    expect(state.reject).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/Are you sure you want to reject this request/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Reject Reason/), 'Busy week');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(state.reject).toHaveBeenCalledWith({ id: 5, reason: 'Busy week' }, expect.anything());
  });

  it('selected requests are approved together', async () => {
    state.rows = [request(), request({ id: 6, employee: { id: 10, name: 'Sam Lee', badge_id: 'EMP0010', photo_url: null } })];
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Select (2)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Approve Selected' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Approve' }));
    expect(state.bulk).toHaveBeenCalledWith({ decision: 'approve', ids: [5, 6] }, expect.anything());
  });

  it('a viewer sees the requests but has no decision buttons or checkboxes', () => {
    state.grants = { 'leave.leave_request.view': 'direct_reports' };
    state.rows = [request({ can: { approve: false, reject: false, cancel: false } })];
    show(<LeaveRequestsPage />);
    expect(screen.queryByRole('button', { name: /^(Approve|Reject) .*request$|Selected$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Select \(/ })).not.toBeInTheDocument();
  });

  it('an approver can reject approved leave that has not started: the reason is asked and the days go back', async () => {
    state.grants = { ...MANAGER };
    state.rows = [request({ status: 'approved', can: { approve: false, reject: true, cancel: false } })];
    render(<LeaveRequestsPage />);
    expect(screen.queryByRole('button', { name: /^Cancel / })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: "Reject Hannah Kim's request" }));
    await userEvent.type(screen.getByLabelText(/Reason/), 'Release week, please move it');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(state.reject).toHaveBeenCalledWith({ id: 5, reason: 'Release week, please move it' }, expect.anything());
  });

  it('HR can cancel approved leave, after confirming', async () => {
    state.grants = { ...MANAGER, 'leave.leave_request.edit': 'all' };
    state.rows = [request({ status: 'approved', can: { approve: false, reject: false, cancel: true } })];
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: "Cancel Hannah Kim's approved leave" }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Cancel Leave' }));
    expect(state.cancel).toHaveBeenCalledWith(5, expect.anything());
  });

  it('the details show the balance and who else is off, with the decision buttons', async () => {
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByText('Hannah Kim (EMP0009)'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('region', { name: 'Balance' })).toHaveTextContent('18 days left of 20 days');
    expect(within(dialog).getByRole('region', { name: 'Also on leave' })).toHaveTextContent('Sam Lee');
    expect(within(dialog).getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });

  it('warns the approver when the leave type was edited and the waiting request no longer follows it, and says nothing otherwise', async () => {
    state.detail = { ...state.detail, policy_problem: 'Annual Leave does not allow half days.' };
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByText('Hannah Kim (EMP0009)'));
    expect(within(screen.getByRole('dialog')).getByRole('region', { name: 'Rule changed' })).toHaveTextContent('Annual Leave does not allow half days. This request cannot be approved: reject it, or ask Hannah Kim to apply again.');
  });

  it('shows no rule warning for a request that still follows its leave type', async () => {
    show(<LeaveRequestsPage />);
    await userEvent.click(screen.getByText('Hannah Kim (EMP0009)'));
    expect(within(screen.getByRole('dialog')).queryByRole('region', { name: 'Rule changed' })).not.toBeInTheDocument();
  });

  it('inside an employee’s profile it lists only that employee’s requests, in every status, with no heading or search of its own', () => {
    show(<LeaveRequestsPage employeeId={9} />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ employee_id: 9, status: undefined }));
    expect(screen.queryByRole('heading', { name: 'Leave Requests' })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/search/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Approve Hannah Kim's request" })).toBeInTheDocument();
  });

  it('the list names the leave type of every request', () => {
    show(<LeaveRequestsPage />);
    expect(screen.getByRole('columnheader', { name: 'Leave Type' })).toBeInTheDocument();
    expect(screen.getAllByText('Annual Leave').length).toBeGreaterThan(0);
  });
});
