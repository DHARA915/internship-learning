import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { DepartmentFormDialog } from '@/modules/settings/submodules/organization/components/DepartmentFormDialog';
import type { Department } from '@/modules/settings/submodules/organization/types/organization.types';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/settings/useOrganization', () => ({
  useOrganizationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const MANAGERS = [{ value: '1', label: 'Jane Doe' }];
const onClose = vi.fn();
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 1 }); state.update.mockResolvedValue({ id: 1 }); });

describe('Department form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<DepartmentFormDialog target="new" onClose={onClose} managers={MANAGERS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Department is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('manager is optional: sends null when none is chosen', async () => {
    render(<DepartmentFormDialog target="new" onClose={onClose} managers={MANAGERS} />);
    await userEvent.type(screen.getByLabelText(/^Department/), 'Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Engineering', manager_id: null });
    expect(onClose).toHaveBeenCalled();
  });

  it('sends the chosen manager id as a number', async () => {
    render(<DepartmentFormDialog target="new" onClose={onClose} managers={MANAGERS} />);
    await userEvent.type(screen.getByLabelText(/^Department/), 'Engineering');
    await pick(/Manager/, 'Jane Doe');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Engineering', manager_id: 1 });
  });

  it('"Save And Add Another" saves, empties the form and stays open', async () => {
    render(<DepartmentFormDialog target="new" onClose={onClose} managers={MANAGERS} />);
    await userEvent.type(screen.getByLabelText(/^Department/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Department/)).toHaveValue('');
  });

  it('has no "Save And Add Another" when editing', () => {
    render(<DepartmentFormDialog target={{ id: 1, name: 'Engineering', manager_id: null, manager_name: null }} onClose={onClose} managers={MANAGERS} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { name: 'A department named "Engineering" already exists.' }));
    render(<DepartmentFormDialog target="new" onClose={onClose} managers={MANAGERS} />);
    await userEvent.type(screen.getByLabelText(/^Department/), 'Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    const department: Department = { id: 3, name: 'Engineering', manager_id: 1, manager_name: 'Jane Doe' };
    render(<DepartmentFormDialog target={department} onClose={onClose} managers={MANAGERS} />);
    expect(screen.getByLabelText(/^Department/)).toHaveValue('Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 3, body: { name: 'Engineering', manager_id: 1 } });
  });
});
