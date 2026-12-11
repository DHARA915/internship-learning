import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDay } from '@/modules/attendance/submodules/attendances/types/attendance.types';
import { DayRequestDialog, type DayRequestTarget } from '@/modules/attendance/submodules/requests/components/DayRequestDialog';

const state = vi.hoisted(() => ({ days: {} as Record<string, unknown>, sessions: [] as unknown[], create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({
  useAttendances: (params: { date_from: string }) => ({ data: { data: state.days[params.date_from] ? [state.days[params.date_from]] : [], total: 1, page: 1, per_page: 1 } }),
  useAttendanceDay: (id?: number) => ({ data: id ? { sessions: state.sessions } : undefined }),
}));
vi.mock('@/hooks/queries/attendance/useAttendanceRequests', () => ({
  useShiftOn: () => ({ data: { shift: null }, isPending: false }),
  useAttendanceRequestMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const day = (patch: Partial<AttendanceDay> = {}): AttendanceDay => ({
  id: 1, day_credit: 'full', employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null }, leave: null, attendance_date: '2026-12-08', shift: { id: 1, name: 'Regular Shift', start_time: '09:00', end_time: '18:00' },
  check_in_time: '09:40:00', check_out_time: '18:00:00', worked_minutes: 500, break_minutes: 0, late_minutes: 40, early_out_minutes: 0, short_minutes: 0, overtime_minutes: 0,
  approved_overtime_minutes: 0, ot_status: 'none', clock_status: 'closed', is_validated: false, source: 'clock', notes: null, open_request: null,
  pending_reasons: [{ code: 'late', label: 'Late check-in by 00:40' }], open_overtime: null, overtime_request: null, can: { edit: false, delete: false, request: true, review: false, review_overtime: false, request_overtime: false, edit_overtime: false, delete_overtime: false }, ...patch,
});
const session = (inTime: string, outTime: string) => ({ id: 1, check_in_at: '', check_out_at: 'x', check_in_date: '2026-12-08', check_in_time: `${inTime}:00`, check_out_date: '2026-12-08', check_out_time: `${outTime}:00`, source: 'clock' });
const open = (target: DayRequestTarget) => render(<DayRequestDialog target={target} onClose={vi.fn()} />);
const field = (id: string) => document.getElementById(id) as HTMLInputElement;

beforeEach(() => { vi.clearAllMocks(); state.days = {}; state.sessions = [session('09:40', '18:00')]; });

describe('Ask about a Pending day', () => {
  it('shows the day’s shift with its hours next to Cancel, and Cancel closes the dialog', async () => {
    const onClose = vi.fn();
    render(<DayRequestDialog target={{ mode: 'create', day: day() }} onClose={onClose} />);
    expect(screen.getByText('Regular Shift · 09:00–18:00')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('a time change may use times other than the shift’s; the note says how they will count', async () => {
    open({ mode: 'create', day: day({ pending_reasons: [{ code: 'closed_automatically', label: 'x' }] }) });
    await screen.findByDisplayValue('09:40');
    expect(screen.getByTestId('shift-note')).toHaveTextContent('Your shift is 09:00–18:00. You can ask for other times');
    expect(screen.getByTestId('shift-note')).toHaveTextContent('the day will show late');
    fireEvent.change(field('dr-in-time'), { target: { value: '09:00' } });
    fireEvent.change(field('dr-out-time'), { target: { value: '17:00' } });
    expect(screen.getByTestId('shift-note')).toHaveTextContent('the day will show early out');
    expect(screen.getByTestId('shift-note')).not.toHaveTextContent('late');
  });

  it('from the row: shows why the day is Pending, starts on "Confirm this day" and needs a reason', async () => {
    open({ mode: 'create', day: day() });
    expect(screen.getByText('Why this day is Pending')).toBeInTheDocument();
    expect(screen.getByText('Late check-in by 00:40')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Confirm this day as it is/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(screen.getByText('Reason is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('a quick reason fills the text, and the request is sent as a confirmation for that day', async () => {
    open({ mode: 'create', day: day() });
    await userEvent.click(screen.getByRole('button', { name: 'Traffic or transport delay' }));
    expect(field('dr-reason').value).toBe('Traffic or transport delay');
    await userEvent.type(field('dr-reason'), ' on the ring road');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(state.create).toHaveBeenCalledWith({ kind: 'confirmation', attendance_date: '2026-12-08', description: 'Traffic or transport delay on the ring road' }, expect.anything());
  });

  it('a day closed by the system (forgot to check out) starts on "Change the check-in / check-out", prefilled with the real times', async () => {
    open({ mode: 'create', day: day({ pending_reasons: [{ code: 'closed_automatically', label: 'Nobody checked out, so the system closed the day' }] }) });
    expect(await screen.findByRole('radio', { name: /Change the check-in/ })).toBeChecked();
    expect(field('dr-in-time').value).toBe('09:40');
    expect(field('dr-out-time').value).toBe('18:00');
    fireEvent.change(field('dr-out-time'), { target: { value: '18:30' } });
    await userEvent.type(field('dr-reason'), 'I forgot to check out');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(state.create).toHaveBeenCalledWith({
      kind: 'attendance', attendance_date: '2026-12-08', check_in_date: '2026-12-08', check_in_time: '09:40', check_out_date: '2026-12-08', check_out_time: '18:30', description: 'I forgot to check out',
    }, expect.anything());
  });

  it('refuses a time change shorter than a minute', async () => {
    open({ mode: 'create', day: day({ pending_reasons: [{ code: 'closed_automatically', label: 'x' }] }) });
    await screen.findByDisplayValue('09:40');
    fireEvent.change(field('dr-out-time'), { target: { value: '09:40' } });
    await userEvent.type(field('dr-reason'), 'Wrong time');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(screen.getByText('Check-out must be at least 1 minute after check-in')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('a Confirmed day is final: it says so and nothing can be sent for it', async () => {
    open({ mode: 'create', day: day({ is_validated: true, pending_reasons: [] }) });
    expect(screen.getAllByText(/already Confirmed and cannot be changed/).length).toBeGreaterThan(0);
    await userEvent.type(field('dr-reason'), 'Wrong time');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(state.create).not.toHaveBeenCalled();
  });

  it('a running day and a day that already has a waiting request cannot be asked about', async () => {
    const { unmount } = open({ mode: 'create', day: day({ clock_status: 'working', pending_reasons: [] }) });
    expect(screen.getByText(/still checked in/)).toBeInTheDocument();
    await userEvent.type(field('dr-reason'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(state.create).not.toHaveBeenCalled();
    unmount();
    open({ mode: 'create', day: day({ open_request: { id: 5, kind: 'confirmation' } }) });
    expect(screen.getByText(/confirmation request for this day is already waiting/)).toBeInTheDocument();
    await userEvent.type(field('dr-reason'), 'again');
    await userEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(state.create).not.toHaveBeenCalled();
  });

  it('from the Create button: pick the date; with no attendance that day only a time change makes sense', async () => {
    open({ mode: 'create' });
    fireEvent.change(field('dr-date'), { target: { value: '2026-11-02' } });
    expect(await screen.findByText(/There is no attendance on this day yet/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Confirm this day as it is/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Change the check-in/ })).toBeChecked();
  });

  it('from the Create button, a Pending day found by its date is treated like one from a row', async () => {
    state.days['2026-12-08'] = day();
    open({ mode: 'create' });
    fireEvent.change(field('dr-date'), { target: { value: '2026-12-08' } });
    expect(await screen.findByText('Late check-in by 00:40')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Confirm this day as it is/ })).toBeChecked();
  });
});
