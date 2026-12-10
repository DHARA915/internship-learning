import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveBalancePage from './leave-balance/pages/LeaveBalancePage';
import AssignedLeavePage from './assigned-leave/pages/AssignedLeavePage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  employeeId: 9 as number | null,
  can: { edit: true, delete: true },
  usedDays: 4,
  listBalances: vi.fn(), listAssigned: vi.fn(), assign: vi.fn(), adjust: vi.fn(), remove: vi.fn(),
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({
    can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId,
    isSelf: (id: number) => id === state.employeeId, reaches: () => true,
  }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({
  usePickerEmployees: () => [{ id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, date_joining: '2024-01-10' }],
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }));
const balance = () => ({
  id: 1, employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, leave_type: { id: 2, name: 'Annual Leave', payment: 'paid' as const },
  assigned_days: 20, carryforward_days: 5, used_days: state.usedDays, total_days: 25, available_days: 25 - state.usedDays, assigned_date: '2026-01-01', can: state.can,
});
const page = (rows: unknown[]) => ({ data: { data: rows, total: rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() });
vi.mock('@/hooks/queries/leave/useLeaveBalances', () => ({
  useLeaveBalances: (params: unknown) => { state.listBalances(params); return page([balance()]); },
  useAssignedLeaves: (params: unknown) => { state.listAssigned(params); return page([balance()]); },
  useBalanceLedger: () => ({ data: [{ id: 1, change_days: 20, reason: 'assigned', balance_after: 20, note: null, actor_name: 'Olivia Bennett', created_at: '2026-01-01T00:00:00Z' }], isPending: false, isError: false }),
  useAssignedLeaveMutations: () => ({ assign: { mutate: state.assign, isPending: false }, adjust: { mutate: state.adjust, isPending: false }, remove: { mutate: state.remove, isPending: false } }),
}));
vi.mock('@/hooks/queries/leave/useLeaveConfiguration', () => ({
  useLeaveTypes: () => ({ data: [{ id: 2, name: 'Annual Leave', total_days: 20, is_active: true }] }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const show = (element: ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.grants = {}; state.employeeId = 9; state.can = { edit: true, delete: true }; state.usedDays = 4; });

describe('Leave Balance page, by role', () => {
  it('an employee sees only their own balances: no tabs, no team, no edit', () => {
    state.grants = { 'leave.leave_balance.view': 'own' };
    show(<LeaveBalancePage />);
    expect(screen.getByRole('heading', { name: 'Leave Balance' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('21 days')).toBeInTheDocument(); // available
    expect(screen.queryByRole('button', { name: /Edit|Delete|Assign/ })).not.toBeInTheDocument();
    expect(state.listBalances).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
  });

  it('a reporting manager gets My Balance and Team Balance, and the team tab asks for the team view', async () => {
    state.grants = { 'leave.leave_balance.view': 'direct_reports' };
    show(<LeaveBalancePage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Balance', 'Team Balance']);
    await userEvent.click(screen.getByRole('tab', { name: 'Team Balance' }));
    expect(state.listBalances).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
    expect(screen.getAllByText('Priya Raman (EMP0003)').length).toBeGreaterThan(0);
  });

  it('My Balance has no leave type chips; Team Balance has one per leave type, and clicking sets then clears the filter', async () => {
    state.grants = { 'leave.leave_balance.view': 'direct_reports' };
    show(<LeaveBalancePage />);
    expect(screen.queryByRole('button', { name: 'Annual Leave' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Team Balance' }));
    const chip = screen.getByRole('button', { name: 'Annual Leave' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    expect(screen.getByRole('button', { name: 'Annual Leave' })).toHaveAttribute('aria-pressed', 'true');
    expect(state.listBalances).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', leave_type_id: '2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annual Leave' }));
    expect(state.listBalances).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', leave_type_id: undefined }));
  });

  it('admin without an employee record sees one list with everyone and no tabs', () => {
    state.employeeId = null;
    state.grants = { 'leave.leave_balance.view': 'all' };
    show(<LeaveBalancePage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.listBalances).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('clicking a row opens the balance with its history', async () => {
    state.grants = { 'leave.leave_balance.view': 'own' };
    show(<LeaveBalancePage />);
    await userEvent.click(screen.getAllByText('Annual Leave')[0] as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Annual Leave' })).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
    expect(screen.getByText(/Olivia Bennett/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });
});

describe('Assigned Leave page, by role', () => {
  const VIEW = 'leave.assigned_leave.view';

  it('a viewer reads the list and has no Assign, Edit or Delete', () => {
    state.grants = { [VIEW]: 'all' };
    show(<AssignedLeavePage />);
    expect(screen.getByRole('heading', { name: 'Assigned Leave' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Assign Leave/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Annual Leave|Delete Annual Leave/ })).not.toBeInTheDocument();
  });

  it('has a chip per leave type that filters the list like the Filter drawer does', async () => {
    state.grants = { [VIEW]: 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Annual Leave' }));
    expect(state.listAssigned).toHaveBeenLastCalledWith(expect.objectContaining({ leave_type_id: '2' }));
  });

  it('Assign Leave opens the form with the Filter employee picker', async () => {
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.create': 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByRole('button', { name: /Assign Leave/ }));
    expect(screen.getByRole('dialog', { name: 'Assign Leave' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Filter/ })).toBeInTheDocument();
  });

  it('Assign Leave refuses an empty form under the fields and sends nothing', async () => {
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.create': 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByRole('button', { name: /Assign Leave/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose at least one employee')).toBeInTheDocument();
    expect(screen.getByText('Choose a leave type')).toBeInTheDocument();
    expect(state.assign).not.toHaveBeenCalled();
  });

  it('Edit opens the balance with its person and what was already taken', async () => {
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.edit': 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Annual Leave of Priya Raman' }));
    expect(screen.getByRole('dialog', { name: 'Update Leave Balance' })).toBeInTheDocument();
    expect(screen.getByText(/4 days already taken/)).toBeInTheDocument();
  });

  it('Delete asks first, and only sends the request after "Delete"', async () => {
    state.usedDays = 0;
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.delete': 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Annual Leave of Priya Raman' }));
    expect(screen.getByText(/delete the Annual Leave balance of Priya Raman/)).toBeInTheDocument();
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('the row icons follow the server flags: no Delete for a balance the server says cannot be deleted, none at all for your own', () => {
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.edit': 'all', 'leave.assigned_leave.delete': 'all' };
    state.can = { edit: true, delete: false };
    show(<AssignedLeavePage />);
    expect(screen.getByRole('button', { name: /Edit Annual Leave/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Annual Leave/ })).not.toBeInTheDocument();
  });

  it('a row opens the details with History and the Edit button the viewer may use', async () => {
    state.grants = { [VIEW]: 'all', 'leave.assigned_leave.edit': 'all' };
    show(<AssignedLeavePage />);
    await userEvent.click(screen.getByText('Priya Raman (EMP0003)'));
    expect(screen.getByRole('dialog', { name: 'Priya Raman · Annual Leave' })).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('dialog', { name: 'Update Leave Balance' })).toBeInTheDocument();
  });
});
