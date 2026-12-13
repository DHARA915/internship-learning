import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { JobPositionFormDialog } from '@/modules/settings/submodules/organization/components/JobPositionFormDialog';
import type { JobPosition } from '@/modules/settings/submodules/organization/types/organization.types';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/settings/useOrganization', () => ({
  useOrganizationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DEPARTMENTS = [{ value: '1', label: 'Engineering' }];
const onClose = vi.fn();
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 1 }); state.update.mockResolvedValue({ id: 1 }); });

describe('Job position form', () => {
  it('needs a name and a department: the messages are under their fields and nothing is sent', async () => {
    render(<JobPositionFormDialog target="new" onClose={onClose} departments={DEPARTMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Job Position is required')).toBeInTheDocument();
    expect(screen.getByText('Department is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the name and the chosen department id', async () => {
    render(<JobPositionFormDialog target="new" onClose={onClose} departments={DEPARTMENTS} />);
    await userEvent.type(screen.getByLabelText(/^Job Position/), 'Backend Developer');
    await pick(/Department/, 'Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Backend Developer', department_id: 1 });
    expect(onClose).toHaveBeenCalled();
  });

  it('"Save And Add Another" keeps the chosen department so several positions can be added in a row', async () => {
    render(<JobPositionFormDialog target="new" onClose={onClose} departments={DEPARTMENTS} />);
    await userEvent.type(screen.getByLabelText(/^Job Position/), 'Backend Developer');
    await pick(/Department/, 'Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Job Position/)).toHaveValue('');
    await userEvent.type(screen.getByLabelText(/^Job Position/), 'Office Manager');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenLastCalledWith({ name: 'Office Manager', department_id: 1 });
  });

  it('has no "Save And Add Another" when editing', () => {
    render(<JobPositionFormDialog target={{ id: 1, name: 'Backend Developer', department_id: 1, department_name: 'Engineering' }} onClose={onClose} departments={DEPARTMENTS} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { name: 'A job position named "Backend Developer" already exists in this department.' }));
    render(<JobPositionFormDialog target="new" onClose={onClose} departments={DEPARTMENTS} />);
    await userEvent.type(screen.getByLabelText(/^Job Position/), 'Backend Developer');
    await pick(/Department/, 'Engineering');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    const position: JobPosition = { id: 5, name: 'Backend Developer', department_id: 1, department_name: 'Engineering' };
    render(<JobPositionFormDialog target={position} onClose={onClose} departments={DEPARTMENTS} />);
    expect(screen.getByLabelText(/^Job Position/)).toHaveValue('Backend Developer');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 5, body: { name: 'Backend Developer', department_id: 1 } });
  });
});
