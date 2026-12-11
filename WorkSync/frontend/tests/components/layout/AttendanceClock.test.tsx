import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClockState } from '@/modules/attendance';
import { AttendanceClock } from '@/components/layout/AttendanceClock';

const hooks = vi.hoisted(() => ({
  permission: { can: ((_key: string) => true) as (key: string) => boolean, employeeId: 9 as number | null },
  clock: { data: undefined as ClockState | undefined, dataUpdatedAt: Date.now(), isError: false },
  checkIn: { mutate: vi.fn(), isPending: false as boolean },
  checkOut: { mutate: vi.fn(), isPending: false as boolean },
}));
vi.mock('@/hooks/auth/usePermission', () => ({ usePermission: () => hooks.permission, PERMISSIONS: { attendanceClock: { use: 'attendance.clock.use' } } }));
vi.mock('@/hooks/queries/attendance/useAttendanceClock', () => ({
  useAttendanceClock: () => hooks.clock,
  useAttendanceClockMutations: () => ({ checkIn: hooks.checkIn, checkOut: hooks.checkOut }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const state = (patch: Partial<ClockState> = {}): ClockState => ({
  server_time: new Date().toISOString(), status: 'not_started', attendance_date: null, since: null, first_in: null, last_out: null,
  worked_seconds: 0, break_minutes: 0, sessions: 0, auto_closed: null, leave_today: null, ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  hooks.permission = { can: () => true, employeeId: 9 };
  hooks.clock = { data: state(), dataUpdatedAt: Date.now(), isError: false };
});

describe('AttendanceClock', () => {
  it('idle: shows Check-in and presses it', async () => {
    render(<AttendanceClock />);
    await userEvent.click(screen.getByRole('button', { name: 'Check in' }));
    expect(hooks.checkIn.mutate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Check out' })).not.toBeInTheDocument();
  });

  it('running: shows the time worked (from the server count) and Check Out', async () => {
    hooks.clock = { data: state({ status: 'running', worked_seconds: 3725, since: new Date().toISOString(), sessions: 1 }), dataUpdatedAt: Date.now(), isError: false };
    render(<AttendanceClock />);
    const checkOut = screen.getByRole('button', { name: 'Check out' });
    expect(checkOut).toHaveTextContent('01:02:0');
    expect(checkOut).toHaveTextContent('Check Out');
    await userEvent.click(checkOut);
    expect(hooks.checkOut.mutate).toHaveBeenCalledTimes(1);
  });

  it('after check-out: Check-in again, with today’s total', () => {
    hooks.clock = { data: state({ status: 'checked_out', worked_seconds: 29_100, sessions: 1 }), dataUpdatedAt: Date.now(), isError: false };
    render(<AttendanceClock />);
    expect(screen.getByRole('button', { name: 'Check in' })).toBeInTheDocument();
    expect(screen.getByText('08:05:00')).toBeInTheDocument();
  });

  it('shows nothing without the clock permission or without an employee profile', () => {
    hooks.permission = { can: () => false, employeeId: 9 };
    const { container, rerender } = render(<AttendanceClock />);
    expect(container).toBeEmptyDOMElement();
    hooks.permission = { can: () => true, employeeId: null };
    rerender(<AttendanceClock />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing while the first answer is on its way', () => {
    hooks.clock = { data: undefined, dataUpdatedAt: 0, isError: false };
    const { container } = render(<AttendanceClock />);
    expect(container).toBeEmptyDOMElement();
  });

  it('disables the button while a press is being sent', () => {
    hooks.checkIn.isPending = true;
    render(<AttendanceClock />);
    expect(screen.getByRole('button', { name: 'Check in' })).toBeDisabled();
    hooks.checkIn.isPending = false;
  });

  it('on approved leave: shows no badge in the header, and still lets the employee check in', async () => {
    hooks.clock = { data: state({ leave_today: { leave_type: 'Annual Leave', payment: 'paid', part: 'first_half' } }), dataUpdatedAt: Date.now(), isError: false };
    render(<AttendanceClock />);
    expect(screen.queryByText(/^On /)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check in' })).toBeEnabled();
  });
});
