import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShiftRequestFormDialog } from '@/modules/employee/submodules/requests/components/ShiftRequestFormDialog';

const state = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ employeeId: 9, isSuperAdmin: false, can: () => false }),
}));
vi.mock('@/hooks/queries/employee/useShiftRequests', () => ({
  useShiftRequestOptions: () => ({ data: {
    employees: [{ id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', shift_id: 1, reporting_manager_id: 2 }],
    shifts: [{ id: 1, name: 'Day' }, { id: 2, name: 'Night' }],
    partners: [{ id: 3, name: 'Priya Raman', badge_id: 'EMP0003', shift_id: 2, reporting_manager_id: 2 }, { id: 4, name: 'Other Team', badge_id: 'EMP0004', shift_id: 2, reporting_manager_id: 8 }],
  } }),
  useShiftRequestMutations: () => ({ save: { mutateAsync: state.save } }),
}));
vi.mock('@/modules/employee/submodules/configuration/components/CreateConfigItemDialog', () => ({ CreateConfigItemDialog: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const today = new Date().toLocaleDateString('en-CA');
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.save.mockResolvedValue({}); });
const choose = async (name: RegExp, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
const show = (kind: 'requests' | 'allocations' = 'requests') => render(<ShiftRequestFormDialog target={{ mode: 'create' }} kind={kind} onClose={onClose} />);

describe('Shift Request form', () => {
  it('asks for the shift and a description, and sends nothing while they are missing', async () => {
    show();
    expect(screen.getByRole('dialog', { name: 'Create Shift Request' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Requesting shift is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('does not offer the shift the employee already works, and sends the request', async () => {
    show();
    await userEvent.click(screen.getByRole('combobox', { name: /Requesting Shift/ }));
    expect(screen.queryByRole('option', { name: 'Day' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: 'Night' }));
    await userEvent.type(screen.getByLabelText(/Description/), 'Night project');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({
      id: undefined,
      input: { employee_id: 9, shift_id: 2, requested_date: today, requested_till: today, is_permanent: false, reallocate_to: null, description: 'Night project' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('a swap asks who takes over, offers only colleagues with the same manager on that shift, and has no permanent switch', async () => {
    show('allocations');
    expect(screen.getByRole('dialog', { name: 'Shift Swap Request' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /Permanent Request/ })).not.toBeInTheDocument();
    await choose(/Requesting Shift/, 'Night');
    await userEvent.type(screen.getByLabelText(/Description/), 'Swap');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose the employee who takes over the shift')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Reallocate Employee/ }));
    expect(screen.queryByRole('option', { name: /Other Team/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: 'Priya Raman (EMP0003)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({ id: undefined, input: expect.objectContaining({ shift_id: 2, reallocate_to: 3 }) });
  });
});
