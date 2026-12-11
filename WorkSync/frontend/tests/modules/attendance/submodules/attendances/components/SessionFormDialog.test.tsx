import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionFormDialog } from '@/modules/attendance/submodules/attendances/components/SessionFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), editSession: vi.fn() }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: { employees: [{ id: 9, name: 'Hannah Kim' }] } }) }));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({
  useAttendanceMutations: () => ({ create: { mutate: state.create, isPending: false }, editSession: { mutate: state.editSession, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => vi.clearAllMocks());

describe('Attendance session form', () => {
  it('create asks for the employee, the date and both times, and sends nothing while they are missing', async () => {
    render(<SessionFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Create Attendance' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Employee is required')).toBeInTheDocument();
    expect(screen.getByText('Attendance date is required')).toBeInTheDocument();
    expect(screen.getAllByText('Required')).toHaveLength(4);
    expect(state.create).not.toHaveBeenCalled();
  });

  it('the attendance date fills the empty check-in and check-out dates, and the day is created', async () => {
    render(<SessionFormDialog target={{ mode: 'create', employeeId: 9 }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Attendance Date/), '2026-12-07');
    expect(screen.getByLabelText(/Check-In Date/)).toHaveValue('2026-12-07');
    expect(screen.getByLabelText(/Check-Out Date/)).toHaveValue('2026-12-07');
    await userEvent.type(screen.getByLabelText('Check-In', { exact: false, selector: '#sf-in-time' }), '0930');
    await userEvent.type(screen.getByLabelText('Check-Out', { exact: false, selector: '#sf-out-time' }), '1800');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(
      { employee_id: 9, attendance_date: '2026-12-07', check_in_date: '2026-12-07', check_in_time: '09:30', check_out_date: '2026-12-07', check_out_time: '18:00', notes: undefined },
      expect.anything(),
    );
  });

  it('edit opens filled in, asks only for the times, and sends the corrected session', async () => {
    const values = { check_in_date: '2026-12-07', check_in_time: '09:30', check_out_date: '2026-12-07', check_out_time: '18:00' };
    render(<SessionFormDialog target={{ mode: 'edit', dayId: 4, sessionId: 8, values }} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Update Attendance' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Attendance Date/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.editSession).toHaveBeenCalledWith({ id: 4, sessionId: 8, values }, expect.anything());
  });
});
