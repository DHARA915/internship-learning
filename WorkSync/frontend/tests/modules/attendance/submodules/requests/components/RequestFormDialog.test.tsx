import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDay } from '@/modules/attendance/submodules/attendances/types/attendance.types';
import { RequestFormDialog } from '@/modules/attendance/submodules/requests/components/RequestFormDialog';

const state = vi.hoisted(() => ({ days: {} as Record<string, unknown>, create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({
  useAttendances: (params: { date_from: string }) => ({ data: { data: state.days[params.date_from] ? [state.days[params.date_from]] : [], total: 1, page: 1, per_page: 1 } }),
  }));
vi.mock('@/hooks/queries/attendance/useAttendanceRequests', () => ({
  useShiftOn: () => ({ data: { shift: null }, isPending: false }),
  useAttendanceRequestMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const day = (date: string, patch: Partial<AttendanceDay> = {}) => ({
  id: 1, attendance_date: date, overtime_minutes: 156, ot_status: 'none', approved_overtime_minutes: 0, ...patch,
});
const open = () => render(<RequestFormDialog target={{ mode: 'create' }} onClose={vi.fn()} />);
const pickDate = (date: string) => fireEvent.change(document.getElementById('ar-date')!, { target: { value: date } });
const hours = () => (document.getElementById('ar-overtime') as HTMLInputElement).value;

beforeEach(() => {
  vi.clearAllMocks();
  state.days = { '2026-12-03': day('2026-12-03'), '2026-12-04': day('2026-12-04', { overtime_minutes: 45 }), '2026-12-05': day('2026-12-05', { overtime_minutes: 0 }), '2026-12-06': day('2026-12-06', { ot_status: 'approved' }) };
});

describe('Overtime request form', () => {
  it('fills the hours from the day’s overtime when the date is picked, and refills for another date', async () => {
    open();
    expect(screen.getByText(/the hours are filled from your attendance/)).toBeInTheDocument();
    pickDate('2026-12-03');
    expect(await screen.findByDisplayValue('02:36')).toBeInTheDocument();
    expect(screen.getByText(/Overtime on this day: 02:36. You can lower it \(at least 30 minutes\), not raise it./)).toBeInTheDocument();
    pickDate('2026-12-04');
    expect(await screen.findByDisplayValue('00:45')).toBeInTheDocument();
  });

  it('keeps the hours in HH:MM by itself: typing digits adds the colon, nobody types ":"', async () => {
    open();
    pickDate('2026-12-03');
    await screen.findByDisplayValue('02:36');
    await userEvent.clear(document.getElementById('ar-overtime')!);
    await userEvent.type(document.getElementById('ar-overtime')!, '0145');
    expect(hours()).toBe('01:45');
    await userEvent.clear(document.getElementById('ar-overtime')!);
    await userEvent.type(document.getElementById('ar-overtime')!, '9a8');
    expect(hours()).toBe('98');
  });

  it('lets the employee lower the hours and sends what they typed', async () => {
    open();
    pickDate('2026-12-03');
    await screen.findByDisplayValue('02:36');
    await userEvent.clear(document.getElementById('ar-overtime')!);
    await userEvent.type(document.getElementById('ar-overtime')!, '01:00');
    await userEvent.type(document.getElementById('ar-description')!, 'Release night');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ kind: 'overtime', attendance_date: '2026-12-03', overtime_minutes: 60, description: 'Release night' }, expect.anything());
    expect(hours()).toBe('01:00');
  });

  it('refuses more than the day’s overtime and does not send it', async () => {
    open();
    pickDate('2026-12-03');
    await screen.findByDisplayValue('02:36');
    await userEvent.clear(document.getElementById('ar-overtime')!);
    await userEvent.type(document.getElementById('ar-overtime')!, '03:00');
    await userEvent.type(document.getElementById('ar-description')!, 'More');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('At most 02:36: the overtime on this day.')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('says so when the day has no overtime, no attendance, or its overtime is already approved', async () => {
    open();
    await userEvent.type(document.getElementById('ar-description')!, 'x');
    for (const [date, message] of [['2026-12-05', 'There is no overtime on this day.'], ['2026-11-01', 'There is no attendance on this day.'], ['2026-12-06', 'Overtime for this day is already approved.']] as const) {
      pickDate(date);
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getAllByText(message).length).toBeGreaterThan(0);
    }
    expect(state.create).not.toHaveBeenCalled();
  });
});
