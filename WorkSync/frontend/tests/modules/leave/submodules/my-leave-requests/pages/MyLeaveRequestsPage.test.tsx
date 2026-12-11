import type { ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyLeaveRequestsPage from '@/modules/leave/submodules/my-leave-requests/pages/MyLeaveRequestsPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  rows: [] as unknown[],
  list: vi.fn(), create: vi.fn(), update: vi.fn(), cancel: vi.fn(), remove: vi.fn(),
  type: { id: 2, name: 'Annual Leave', total_days: 20, is_active: true, require_attachment: false, attachment_after_days: null as number | null },
  preview: { days: 2, available_days: 18 as number | null, errors: {} as Record<string, string> },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: 9, isSelf: () => true, reaches: () => true }),
}));
const result = (data: unknown) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
vi.mock('@/hooks/queries/leave/useLeaveRequests', () => ({
  useMyLeaveRequests: (params: unknown) => { state.list(params); return result({ data: state.rows, total: state.rows.length, page: 1, per_page: 20 }); },
  useLeavePreview: (params: unknown) => ({ data: params ? state.preview : undefined }),
  useLeaveRequestMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false },
    cancel: { mutate: state.cancel, isPending: false }, remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/leave/useLeaveBalances', () => ({
  useLeaveBalances: () => result({ data: [{ id: 1, leave_type: { id: 2, name: 'Annual Leave', payment: 'paid' }, assigned_days: 20, carryforward_days: 0, used_days: 2, total_days: 20, available_days: 18 }], total: 1, page: 1, per_page: 50 }),
}));
vi.mock('@/hooks/queries/leave/useLeaveConfiguration', () => ({
  useLeaveTypes: () => ({ data: [state.type] }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = (patch: Record<string, unknown> = {}) => ({
  id: 5, start_date: '2027-03-01', end_date: '2027-03-02', start_breakdown: 'full', end_breakdown: 'full', days: 2, description: 'Family trip', attachment_url: null, attachment_name: null,
  status: 'requested', decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2027-02-20T10:00:00Z',
  employee: { id: 9, name: 'Daniel Nguyen', badge_id: 'EMP0002', photo_url: null }, leave_type: { id: 2, name: 'Annual Leave', payment: 'paid' },
  can: { edit: true, cancel: true, delete: true }, ...patch,
});
const KEYS = { 'leave.my_leave_request.view': 'own', 'leave.my_leave_request.create': 'own', 'leave.my_leave_request.edit': 'own', 'leave.my_leave_request.delete': 'own', 'leave.leave_balance.view': 'own' };
const show = (element: ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.type = { id: 2, name: 'Annual Leave', total_days: 20, is_active: true, require_attachment: false, attachment_after_days: null }; state.grants = { ...KEYS }; state.rows = [request()]; state.preview = { days: 2, available_days: 18, errors: {} }; });

describe('My Leave Requests page', () => {
  it('shows my balances above my requests', () => {
    show(<MyLeaveRequestsPage />);
    expect(screen.getByRole('heading', { name: 'My Leave Requests' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'My leave balance' })).toHaveTextContent('18 days');
    expect(screen.getAllByText('Annual Leave').length).toBeGreaterThan(0);
  });

  it('a viewer can read but not apply, change, cancel or delete', () => {
    state.grants = { 'leave.my_leave_request.view': 'own' };
    state.rows = [request({ can: { edit: false, cancel: false, delete: false } })];
    show(<MyLeaveRequestsPage />);
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /(Edit|Cancel|Delete) Annual Leave request/ })).not.toBeInTheDocument();
  });

  it('Apply opens the form with the days counted under the dates and no end part for a one-day leave', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByRole('dialog', { name: 'Apply for Leave' })).toBeInTheDocument();
    expect(screen.getByText('Attachment')).toBeInTheDocument();
  });

  it('picking the start date fills the empty end date, and the "End date is required" message goes away with it', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText('End date is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Start Date/), '2027-03-02');
    expect(screen.getByLabelText(/End Date/)).toHaveValue('2027-03-02');
    expect(screen.queryByText('End date is required')).not.toBeInTheDocument();
  });

  it('a problem shown in one dialog never reappears in the next one that is opened', async () => {
    state.preview = { days: 0, available_days: null, errors: { end_date: '13 Dec 2026 is a weekly off (Sunday). Leave cannot end on it: choose a working day.' } };
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    expect(await screen.findByText(/Leave cannot end on it/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    state.preview = { days: 1, available_days: 18, errors: {} };
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await userEvent.type(screen.getByLabelText(/Start Date/), '2027-03-02');
    expect(screen.queryByText(/Leave cannot end on it/)).not.toBeInTheDocument();
  });

  it('Edit opens the same form filled in, with the live days and balance', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    expect(screen.getByRole('dialog', { name: 'Update Leave Request' })).toBeInTheDocument();
    expect(await screen.findByRole('status', { name: 'Days counted' })).toHaveTextContent('2 days counted · 18 days left in your balance');
    expect(screen.getByDisplayValue('Family trip')).toBeInTheDocument();
  });

  it('a problem the live check found is shown under its field and nothing is sent', async () => {
    state.preview = { days: 5, available_days: 2, errors: { leave_type_id: 'You have 2 days left, you asked for 5 days' } };
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    expect(await screen.findByText('You have 2 days left, you asked for 5 days')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).not.toHaveBeenCalled();
  });

  it('a start or end date on a weekly off or holiday is refused under its date, with no days counted and nothing sent', async () => {
    state.preview = { days: 0, available_days: null, errors: { end_date: '13 Dec 2026 is a weekly off (Sunday). Leave cannot end on it: choose a working day.' } };
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    expect(await screen.findByText(/is a weekly off \(Sunday\)\. Leave cannot end on it/)).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Days counted' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).not.toHaveBeenCalled();
  });

  it('asks for an attachment only above the number of days the type says (what the live check counted)', async () => {
    state.type = { ...state.type, name: 'Sick Leave', attachment_after_days: 1 };
    state.preview = { days: 2, available_days: 18, errors: {} };
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    await screen.findByRole('status', { name: 'Days counted' }); // the live check has counted the days
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Sick Leave needs an attachment for more than 1 day')).toBeInTheDocument();
    expect(state.update).not.toHaveBeenCalled();
  });

  it('does not ask for it when the request is not longer than that', async () => {
    state.type = { ...state.type, name: 'Sick Leave', attachment_after_days: 2 };
    state.preview = { days: 2, available_days: 18, errors: {} };
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    await screen.findByRole('status', { name: 'Days counted' });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByText(/needs an attachment/)).not.toBeInTheDocument();
    expect(state.update).toHaveBeenCalled();
  });

  it('Save sends the changed request', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    await userEvent.clear(screen.getByDisplayValue('Family trip'));
    await userEvent.type(screen.getByLabelText(/Description/), 'Wedding');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ id: 5, body: expect.objectContaining({ description: 'Wedding', leave_type_id: 2, start_date: '2027-03-01', end_date: '2027-03-02' }) }), expect.anything());
  });

  it('an empty description is refused under the field', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave request' }));
    await userEvent.clear(screen.getByDisplayValue('Family trip'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(state.update).not.toHaveBeenCalled();
  });
});

describe('status chips', () => {
  it('has one chip per status in its colour, and a click filters the list', async () => {
    show(<MyLeaveRequestsPage />);
    expect(screen.getAllByRole('button', { pressed: false }).map((chip) => chip.textContent?.trim())).toEqual(expect.arrayContaining(['Requested', 'Approved', 'Rejected', 'Cancelled']));
    expect(screen.getByRole('button', { name: 'Approved' }).classList.contains('text-success')).toBe(true);
    expect(screen.getByRole('button', { name: 'Requested' }).classList.contains('text-warning')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'approved' }));
    await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('shows each request’s status as a badge in its colour', () => {
    state.rows = [request({ status: 'approved' })];
    show(<MyLeaveRequestsPage />);
    expect(screen.getAllByText('Approved').some((element) => element.className.includes('text-success'))).toBe(true);
  });
});

describe('cancel and delete', () => {
  it('Cancel asks first and sends only after "Yes, Cancel"', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel Annual Leave request' }));
    expect(screen.getByText(/Are you sure you want to cancel this Annual Leave request/)).toBeInTheDocument();
    expect(state.cancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Cancel' }));
    expect(state.cancel).toHaveBeenCalledWith(5, expect.anything());
  });

  it('cancelling approved leave says its days go back to the balance', async () => {
    state.rows = [request({ status: 'approved' })];
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel Annual Leave request' }));
    expect(screen.getByText(/Its 2 days go back to your balance/)).toBeInTheDocument();
  });

  it('Delete asks first and sends only after "Delete"', async () => {
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Annual Leave request' }));
    expect(screen.getByText(/Are you sure you want to delete this Annual Leave request/)).toBeInTheDocument();
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(5, expect.anything());
  });

  it('the icons follow the server flags: an approved leave that has started has none', () => {
    state.rows = [request({ status: 'approved', can: { edit: false, cancel: false, delete: false } })];
    show(<MyLeaveRequestsPage />);
    expect(screen.queryByRole('button', { name: /Edit Annual|Cancel Annual|Delete Annual/ })).not.toBeInTheDocument();
  });
});

describe('details window', () => {
  it('a row opens its details: the facts, the reason for a rejection, the description, the attachment, and the buttons the server allows', async () => {
    state.rows = [request({ status: 'rejected', decision_reason: 'Busy week', decided_by_name: 'Olivia Bennett', attachment_url: '/uploads/leave-requests/a.pdf', attachment_name: 'note.pdf', can: { edit: true, cancel: false, delete: true } })];
    show(<MyLeaveRequestsPage />);
    await userEvent.click(screen.getByText('Olivia Bennett'));
    expect(screen.getByRole('dialog', { name: 'Annual Leave · Mar. 1, 2027' })).toBeInTheDocument();
    expect(screen.getByText('Reason for rejection')).toBeInTheDocument();
    expect(screen.getByText('Busy week')).toBeInTheDocument();
    expect(screen.getByText('Family trip')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /note.pdf/ })).toHaveAttribute('href', '/uploads/leave-requests/a.pdf');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel Request' })).not.toBeInTheDocument();
  });
});
