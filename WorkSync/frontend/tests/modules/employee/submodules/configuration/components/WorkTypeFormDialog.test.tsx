import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkTypeFormDialog } from '@/modules/employee/submodules/configuration/components/WorkTypeFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 2 }); });

describe('Work type form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<WorkTypeFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Work Type is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('saves the trimmed name and closes', async () => {
    render(<WorkTypeFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Work Type/), '  Remote  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Remote' });
    expect(onClose).toHaveBeenCalled();
  });
});
