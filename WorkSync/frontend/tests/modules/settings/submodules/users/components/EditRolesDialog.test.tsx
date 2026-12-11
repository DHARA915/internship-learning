import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditRolesDialog } from '@/modules/settings/submodules/users/components/EditRolesDialog';

const state = vi.hoisted(() => ({ setRoles: vi.fn() }));
vi.mock('@/hooks/queries/settings/useAccounts', () => ({
  useAssignableRoles: () => ({ data: [{ id: 1, name: 'HR Executive', assignable: true }, { id: 2, name: 'Recruiter', assignable: true }] }),
  useAccountMutations: () => ({ setRoles: { mutate: state.setRoles, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const account = { id: 5, full_name: 'Hannah Kim', roles: [{ id: 1, name: 'HR Executive' }] } as never;
beforeEach(() => vi.clearAllMocks());

describe('Edit roles of a login', () => {
  it('starts on the role the login has and saves the one picked instead', async () => {
    render(<EditRolesDialog account={account} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: /Roles — Hannah Kim/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /HR Executive/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Recruiter/ }));
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.setRoles).toHaveBeenCalledWith({ id: 5, roleIds: [2] }, expect.anything());
  });

  it('saves the unchanged roles as they are', async () => {
    render(<EditRolesDialog account={account} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.setRoles).toHaveBeenCalledWith({ id: 5, roleIds: [1] }, expect.anything());
  });
});
