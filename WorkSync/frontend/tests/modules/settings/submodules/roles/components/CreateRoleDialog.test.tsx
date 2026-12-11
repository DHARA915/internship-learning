import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { CreateRoleDialog } from '@/modules/settings/submodules/roles/components/CreateRoleDialog';

const state = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@/hooks/queries/settings/useRoles', () => ({ useRoleMutations: () => ({ create: { mutate: state.create, isPending: false } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const roles = [{ id: 1, name: 'HR Executive', grants_all: false }, { id: 2, name: 'Admin', grants_all: true }] as never;
const onCreated = vi.fn();
const onClose = vi.fn();
beforeEach(() => vi.clearAllMocks());
const show = () => render(<CreateRoleDialog open roles={roles} onClose={onClose} onCreated={onCreated} />);

describe('Create role', () => {
  it('needs a name of at least two characters', async () => {
    show();
    await userEvent.type(screen.getByLabelText(/Role name/), 'A');
    await userEvent.click(screen.getByRole('button', { name: /Create$/ }));
    expect(await screen.findByText('Enter a role name')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the name, the description and the role it is based on; roles that grant everything are not offered', async () => {
    show();
    await userEvent.type(screen.getByLabelText(/Role name/), '  Recruiter ');
    await userEvent.type(screen.getByLabelText(/Description/), 'Hires people');
    await userEvent.click(screen.getByRole('combobox', { name: /Based on/ }));
    expect(screen.queryByRole('option', { name: 'Admin' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: 'HR Executive' }));
    await userEvent.click(screen.getByRole('button', { name: /Create$/ }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Recruiter', description: 'Hires people', parent_role_id: 1 }, expect.anything());
  });

  it('a role with no description and no parent sends neither', async () => {
    show();
    await userEvent.type(screen.getByLabelText(/Role name/), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: /Create$/ }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Intern', description: undefined, parent_role_id: null }, expect.anything());
  });

  it('shows the server’s message under the field it names', async () => {
    state.create.mockImplementation((_body: unknown, options: { onError: (error: Error) => void }) => options.onError(new ApiError('Could not create', 422, { name: 'A role with this name exists' })));
    show();
    await userEvent.type(screen.getByLabelText(/Role name/), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: /Create$/ }));
    expect(await screen.findByText('A role with this name exists')).toBeInTheDocument();
  });
});
