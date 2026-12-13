import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { JobRoleFormDialog } from '@/modules/settings/submodules/organization/components/JobRoleFormDialog';
import type { JobRole } from '@/modules/settings/submodules/organization/types/organization.types';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/settings/useOrganization', () => ({
  useOrganizationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const JOB_POSITIONS = [{ value: '2', label: 'Backend Developer (Engineering)' }];
const onClose = vi.fn();
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 1 }); state.update.mockResolvedValue({ id: 1 }); });

describe('Job role form', () => {
  it('needs a name and a job position: the messages are under their fields and nothing is sent', async () => {
    render(<JobRoleFormDialog target="new" onClose={onClose} jobPositions={JOB_POSITIONS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Job Role is required')).toBeInTheDocument();
    expect(screen.getByText('Job Position is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the name and the chosen job position id', async () => {
    render(<JobRoleFormDialog target="new" onClose={onClose} jobPositions={JOB_POSITIONS} />);
    await userEvent.type(screen.getByLabelText(/^Job Role/), 'Senior Backend Developer');
    await pick(/Job Position/, 'Backend Developer (Engineering)');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Senior Backend Developer', job_position_id: 2 });
    expect(onClose).toHaveBeenCalled();
  });

  it('"Save And Add Another" keeps the chosen job position so several roles can be added in a row', async () => {
    render(<JobRoleFormDialog target="new" onClose={onClose} jobPositions={JOB_POSITIONS} />);
    await userEvent.type(screen.getByLabelText(/^Job Role/), 'Senior Backend Developer');
    await pick(/Job Position/, 'Backend Developer (Engineering)');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Job Role/)).toHaveValue('');
    await userEvent.type(screen.getByLabelText(/^Job Role/), 'Junior Backend Developer');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenLastCalledWith({ name: 'Junior Backend Developer', job_position_id: 2 });
  });

  it('has no "Save And Add Another" when editing', () => {
    render(<JobRoleFormDialog target={{ id: 1, name: 'Senior Backend Developer', job_position_id: 2, job_position_name: 'Backend Developer', department_name: 'Engineering' }} onClose={onClose} jobPositions={JOB_POSITIONS} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { name: 'A job role named "Senior Backend Developer" already exists under this job position.' }));
    render(<JobRoleFormDialog target="new" onClose={onClose} jobPositions={JOB_POSITIONS} />);
    await userEvent.type(screen.getByLabelText(/^Job Role/), 'Senior Backend Developer');
    await pick(/Job Position/, 'Backend Developer (Engineering)');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    const role: JobRole = { id: 9, name: 'Senior Backend Developer', job_position_id: 2, job_position_name: 'Backend Developer', department_name: 'Engineering' };
    render(<JobRoleFormDialog target={role} onClose={onClose} jobPositions={JOB_POSITIONS} />);
    expect(screen.getByLabelText(/^Job Role/)).toHaveValue('Senior Backend Developer');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 9, body: { name: 'Senior Backend Developer', job_position_id: 2 } });
  });
});
