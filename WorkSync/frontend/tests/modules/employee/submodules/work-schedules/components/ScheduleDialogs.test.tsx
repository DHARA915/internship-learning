import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RosterEditDialog } from '@/modules/employee/submodules/work-schedules/components/RosterEditDialog';
import { RotationAssignFormDialog } from '@/modules/employee/submodules/work-schedules/components/RotationAssignFormDialog';

const state = vi.hoisted(() => ({ edit: vi.fn(), create: vi.fn(), update: vi.fn(), superAdmin: false }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: () => false, isSuperAdmin: state.superAdmin }),
}));
vi.mock('@/hooks/queries/employee/useShiftRoster', () => ({ useShiftRosterMutations: () => ({ edit: { mutateAsync: state.edit } }) }));
vi.mock('@/hooks/queries/employee/useRotationAssigns', () => ({
  useRotationOptions: () => ({ data: { employees: [{ id: 3, name: 'Priya Raman', badge_id: 'EMP0003' }], rotations: [{ id: 1, name: 'Day-Night' }] } }),
  useRotationAssignMutations: () => ({ create: { mutateAsync: state.create }, update: { mutateAsync: state.update } }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [], withWorkInfo: (list: unknown[]) => list }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }) }));
vi.mock('@/modules/employee/submodules/configuration/components/CreateConfigItemDialog', () => ({ CreateConfigItemDialog: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const today = new Date().toLocaleDateString('en-CA');
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.superAdmin = false; state.edit.mockResolvedValue({}); state.create.mockResolvedValue({ created: 1, closed_requests: 0 }); state.update.mockResolvedValue({}); });

const target = (source: 'roster' | 'regular' = 'regular') => ({
  employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, is_active: true, department: null, job_position: null },
  cell: { date: today, shift_id: 1, shift_name: 'Day', off: false, source, start_time: '09:00', end_time: '18:00' },
});

describe('Shift roster edit', () => {
  it('opens on the chosen day and shift, and saves the change for the day', async () => {
    render(<RosterEditDialog target={target()} shifts={[{ id: 1, name: 'Day' }, { id: 2, name: 'Night' }]} onClose={onClose} />);
    expect(screen.getByLabelText(/From Date/)).toHaveValue(today);
    await userEvent.click(screen.getByRole('combobox', { name: /Shift/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Night' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.edit).toHaveBeenCalledWith({ employee_id: 3, date_from: today, date_to: today, shift_id: 2, clear: false });
    expect(onClose).toHaveBeenCalled();
  });

  it('a day off is sent as no shift', async () => {
    render(<RosterEditDialog target={target()} shifts={[{ id: 1, name: 'Day' }]} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Shift/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Day off' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.edit).toHaveBeenCalledWith(expect.objectContaining({ shift_id: null, clear: false }));
  });

  it('refuses a "to" date before the "from" date', async () => {
    render(<RosterEditDialog target={target()} shifts={[{ id: 1, name: 'Day' }]} onClose={onClose} />);
    await userEvent.clear(screen.getByLabelText(/To Date/));
    await userEvent.type(screen.getByLabelText(/To Date/), '2020-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('To date must be on or after the from date')).toBeInTheDocument();
    expect(state.edit).not.toHaveBeenCalled();
  });

  it('"Remove change" needs no shift and is sent as a clear; it only shows for a roster change', async () => {
    const { unmount } = render(<RosterEditDialog target={target()} shifts={[]} onClose={onClose} />);
    expect(screen.queryByRole('button', { name: 'Remove change' })).not.toBeInTheDocument();
    unmount();
    render(<RosterEditDialog target={{ ...target('roster'), cell: { ...target('roster').cell, shift_id: null, shift_name: null } }} shifts={[]} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove change' }));
    expect(state.edit).toHaveBeenCalledWith(expect.objectContaining({ clear: true, shift_id: null }));
  });

  it('shows the server’s message under the shift and stays open', async () => {
    state.edit.mockRejectedValue(new ApiError('Could not update', 422, { shift: 'This shift no longer exists' }));
    render(<RosterEditDialog target={target()} shifts={[{ id: 1, name: 'Day' }]} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This shift no longer exists')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Rotating shift assignment form', () => {
  const open = () => render(<RotationAssignFormDialog kind="shift" target={{ mode: 'create' }} lockedEmployee={3} onClose={onClose} />);
  const chooseRotation = async () => {
    await userEvent.click(screen.getByRole('combobox', { name: /Rotating Shift/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Day-Night' }));
  };

  it('needs the rotation and, for "After", the number of days', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Rotating Shift is required')).toBeInTheDocument();
    expect(screen.getByText('Enter the number of days')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('after N days: sends the assignment for the locked employee', async () => {
    open();
    await chooseRotation();
    await userEvent.type(screen.getByLabelText(/Rotate After Day/), '7');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ rotation_id: 1, start_date: today, based_on: 'after', rotate_after_days: 7, rotate_every: null, employee_ids: [3] });
    expect(onClose).toHaveBeenCalled();
  });

  it('weekend asks for the weekday instead, and the days field goes away', async () => {
    open();
    await chooseRotation();
    await userEvent.click(screen.getByRole('combobox', { name: /Based On/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Weekend' }));
    expect(screen.queryByLabelText(/Rotate After Day/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a weekday')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Rotate Every/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Friday' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ based_on: 'weekend', rotate_every: 'friday', rotate_after_days: null }));
  });

  it('refuses a start date in the past, except for the Super Admin', async () => {
    open();
    await chooseRotation();
    await userEvent.clear(screen.getByLabelText(/Start Date/));
    await userEvent.type(screen.getByLabelText(/Start Date/), '2020-01-01');
    await userEvent.type(screen.getByLabelText(/Rotate After Day/), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText("The start date can't be in the past")).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });
});
