import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShiftScheduleFormDialog } from '@/modules/employee/submodules/configuration/components/ShiftScheduleFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };
const SHIFTS = [{ value: '2', label: 'Night' }];
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({}); });

describe('Shift schedule form', () => {
  it('creates for several days (Day is a multiselect) and hides the auto check-out time while it is off', async () => {
    render(<ShiftScheduleFormDialog shiftOptions={SHIFTS} target="new" onClose={onClose} />);
    expect(screen.queryByLabelText(/Automatic Check Out Time/)).not.toBeInTheDocument();
    await pick(/^Shift$/, 'Night');
    await userEvent.type(screen.getByLabelText(/Start Time/), '22:00');
    await userEvent.type(screen.getByLabelText(/End Time/), '06:00');
    await pick(/^Day$/, 'Monday');
    await pick(/^Day$/, 'Friday');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({
      shift_id: 2, days: ['monday', 'friday'], is_night_shift: false, auto_checkout: false, auto_checkout_time: '',
    }));
  });

  it('requires the automatic check out time once Enable Automatic Check Out is on', async () => {
    render(<ShiftScheduleFormDialog shiftOptions={SHIFTS} target="new" onClose={onClose} />);
    await userEvent.click(screen.getByLabelText(/Enable Automatic Check Out/));
    expect(screen.getByLabelText(/Automatic Check Out Time/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Automatic Check Out Time is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('edits one day at a time (Day is a single select)', () => {
    render(<ShiftScheduleFormDialog shiftOptions={SHIFTS} target={{
      id: 1, name: '', shift_id: 2, shift_name: 'Night', day: 'monday', start_time: '22:00', end_time: '06:00',
      minimum_working_hours: '07:00', is_night_shift: true, auto_checkout: false, auto_checkout_time: null,
    }} onClose={onClose} />);
    expect(screen.queryByLabelText(/^Day$/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Day$/)).toHaveAttribute('placeholder', 'Monday');
  });

  it('"Save And Add Another" keeps the shift and times but clears the days', async () => {
    render(<ShiftScheduleFormDialog shiftOptions={SHIFTS} target="new" onClose={onClose} />);
    await pick(/^Shift$/, 'Night');
    await userEvent.type(screen.getByLabelText(/Start Time/), '22:00');
    await userEvent.type(screen.getByLabelText(/End Time/), '06:00');
    await pick(/^Day$/, 'Monday');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: /^Shift$/ })).toHaveAttribute('placeholder', 'Night');
  });
});
