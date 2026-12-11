import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeaveTab } from '@/modules/employee/submodules/employees/components/profile/LeaveTab';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, employeeId: 9 as number | null }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({
    can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId,
    isSelf: (id: number) => id === state.employeeId,
    reaches: (key: string, id: number) => (state.grants[key] ?? null) !== null && (state.grants[key] !== 'own' || id === state.employeeId),
  }),
}));
// The pages are tested on their own; here only which one opens for whom.
vi.mock('@/modules/leave/submodules/my-leave-requests/pages/MyLeaveRequestsPage', () => ({ default: ({ employeeId }: { employeeId: number }) => <p>My Leave Requests page for {employeeId}</p> }));
vi.mock('@/modules/leave/submodules/leave-requests/pages/LeaveRequestsPage', () => ({ default: ({ employeeId }: { employeeId: number }) => <p>Leave Requests page for {employeeId}</p> }));
vi.mock('@/modules/leave/submodules/leave-balance/pages/LeaveBalancePage', () => ({ default: ({ employeeId }: { employeeId: number }) => <p>Leave Balance page for {employeeId}</p> }));
vi.mock('@/modules/leave/submodules/calendar/pages/LeaveCalendarPage', () => ({ default: ({ employeeId }: { employeeId: number }) => <p>Leave Calendar page for {employeeId}</p> }));

beforeEach(() => { state.grants = {}; state.employeeId = 9; });

describe('Leave profile tab', () => {
  it('on your own profile it opens My Leave Requests, with balance and calendar beside it', async () => {
    state.grants = { 'leave.my_leave_request.view': 'own', 'leave.leave_balance.view': 'own', 'leave.calendar.view': 'own' };
    render(<LeaveTab employeeId={9} />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Leave Requests', 'Leave Balance', 'Calendar']);
    expect(await screen.findByText('My Leave Requests page for 9')).toBeInTheDocument();
  });

  it('on a team member’s profile a manager sees Leave Requests (to decide), balance and calendar for that employee', async () => {
    state.grants = { 'leave.leave_request.view': 'direct_reports', 'leave.leave_balance.view': 'direct_reports', 'leave.calendar.view': 'direct_reports' };
    render(<LeaveTab employeeId={3} />);
    expect(await screen.findByText('Leave Requests page for 3')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });

  it('shows only the sections the viewer may open for this employee', async () => {
    state.grants = { 'leave.leave_balance.view': 'direct_reports' };
    render(<LeaveTab employeeId={3} />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Leave Balance']);
    expect(await screen.findByText('Leave Balance page for 3')).toBeInTheDocument();
  });

  it('shows nothing when no leave permission reaches this employee (an employee on a colleague’s profile)', () => {
    state.grants = { 'leave.my_leave_request.view': 'own', 'leave.leave_balance.view': 'own', 'leave.calendar.view': 'own' };
    const { container } = render(<LeaveTab employeeId={3} />);
    expect(container).toBeEmptyDOMElement();
  });
});
