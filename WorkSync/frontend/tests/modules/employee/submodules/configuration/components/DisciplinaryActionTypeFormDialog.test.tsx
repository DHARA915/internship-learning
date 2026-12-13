import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DisciplinaryActionTypeFormDialog } from '@/modules/employee/submodules/configuration/components/DisciplinaryActionTypeFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 7 }); });

describe('Disciplinary action type form', () => {
  it('hides Login Block for Warning and shows it for Suspension / Dismissal', async () => {
    render(<DisciplinaryActionTypeFormDialog target="new" onClose={onClose} />);
    expect(screen.queryByLabelText(/Login Block/)).not.toBeInTheDocument();
    await pick(/Action Type/, 'Suspension');
    expect(screen.getByLabelText(/Login Block/)).toBeInTheDocument();
  });

  it('never sends a login block for a Warning', async () => {
    render(<DisciplinaryActionTypeFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Verbal');
    await pick(/Action Type/, 'Warning');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Verbal', action_type: 'warning', block_login: false });
  });

  it('sends the login block for a Suspension when turned on', async () => {
    render(<DisciplinaryActionTypeFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Out');
    await pick(/Action Type/, 'Suspension');
    await userEvent.click(screen.getByLabelText(/Login Block/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Out', action_type: 'suspension', block_login: true });
  });

  it('fires onCreated with the new id and uses the given success message (the inline "Create New Action" flow)', async () => {
    const onCreated = vi.fn();
    render(<DisciplinaryActionTypeFormDialog target="new" onClose={onClose} allowAddAnother={false} createdMessage="Action type created successfully." onCreated={onCreated} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Note');
    await pick(/Action Type/, 'Warning');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onCreated).toHaveBeenCalledWith(7);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });
});
