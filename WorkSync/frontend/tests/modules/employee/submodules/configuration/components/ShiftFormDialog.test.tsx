import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShiftFormDialog } from '@/modules/employee/submodules/configuration/components/ShiftFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 5 }); state.update.mockResolvedValue({ id: 1 }); });

describe('Shift form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<ShiftFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Employee Shift is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the grace time as a number, or null when left empty', async () => {
    render(<ShiftFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Employee Shift/), 'Night');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Night', grace_minutes: null });
    expect(onClose).toHaveBeenCalled();
  });

  it('fires onCreated with the new id (the inline "Create New Shift" flow) and has no Save And Add Another there', async () => {
    const onCreated = vi.fn();
    render(<ShiftFormDialog target="new" onClose={onClose} allowAddAnother={false} onCreated={onCreated} />);
    await userEvent.type(screen.getByLabelText(/^Employee Shift/), 'Morning');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onCreated).toHaveBeenCalledWith(5);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('edit opens filled in and sends the id', async () => {
    render(<ShiftFormDialog target={{ id: 1, name: 'Day', grace_minutes: 15 }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Employee Shift/)).toHaveValue('Day');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { name: 'Day', grace_minutes: 15 } });
  });
});
