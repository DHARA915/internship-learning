import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeTypeFormDialog } from '@/modules/employee/submodules/configuration/components/EmployeeTypeFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({}); });

describe('Employee type form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<EmployeeTypeFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Employee Type is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    render(<EmployeeTypeFormDialog target={{ id: 3, name: 'Contract' }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Employee Type/)).toHaveValue('Contract');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 3, body: { name: 'Contract' } });
  });
});
