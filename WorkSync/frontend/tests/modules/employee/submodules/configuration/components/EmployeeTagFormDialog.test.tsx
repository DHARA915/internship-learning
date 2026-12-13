import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeTagFormDialog } from '@/modules/employee/submodules/configuration/components/EmployeeTagFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({}); });

describe('Employee tag form', () => {
  it('needs a title and starts with black as the default color', async () => {
    render(<EmployeeTagFormDialog target="new" onClose={onClose} />);
    expect(screen.getByLabelText(/Color/)).toHaveValue('#000000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('saves the title and color', async () => {
    render(<EmployeeTagFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Remote Team');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Remote Team', color: '#000000' });
  });

  it('edit opens filled in', () => {
    render(<EmployeeTagFormDialog target={{ id: 1, name: 'VIP', color: '#ff0000' }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('VIP');
    expect(screen.getByLabelText(/Color/)).toHaveValue('#ff0000');
  });
});
