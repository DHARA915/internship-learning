import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RotationFormDialog } from '@/modules/employee/submodules/configuration/components/RotationFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SHIFTS = [{ value: '1', label: 'Morning' }, { value: '2', label: 'Night' }];
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({}); });

describe('Rotation form (rotating shift / rotating work type)', () => {
  it('needs at least 2 steps picked', async () => {
    render(<RotationFormDialog type="rotating-shifts" item="Shift" options={SHIFTS} target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Name/), 'Weekly Rotation');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose at least 2 shifts')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the picked step ids in order, skipping empty rows, and can add more', async () => {
    render(<RotationFormDialog type="rotating-shifts" item="Shift" options={SHIFTS} target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Name/), 'Weekly Rotation');
    await userEvent.click(screen.getByRole('combobox', { name: 'Shift 1' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Night' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Shift 2' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Morning' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add more shift..' }));
    expect(screen.getByRole('combobox', { name: 'Shift 3' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Weekly Rotation', steps: [2, 1] });
  });

  it('edit opens filled in with the saved steps', () => {
    render(<RotationFormDialog type="rotating-work-types" item="Work Type" options={[{ value: '3', label: 'Office' }, { value: '4', label: 'Remote' }]}
      target={{ id: 1, name: 'Hybrid', steps: [{ id: 3, name: 'Office' }, { id: 4, name: 'Remote' }] }} onClose={onClose} />);
    expect(screen.getByLabelText(/Name/)).toHaveValue('Hybrid');
    expect(screen.getByRole('combobox', { name: 'Work Type 1' })).toHaveAttribute('placeholder', 'Office');
  });
});
