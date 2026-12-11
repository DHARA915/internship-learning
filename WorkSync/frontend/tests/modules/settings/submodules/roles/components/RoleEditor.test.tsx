import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RoleEditor } from '@/modules/settings/submodules/roles/components/RoleEditor';
import type { Role, RoleCatalog } from '@/modules/settings/submodules/roles/types/role.types';

const state = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ scopeOf: () => 'all', isSuperAdmin: true, fields: { personal: 'edit', sensitive: 'edit' } }),
}));
vi.mock('@/hooks/queries/settings/useRoles', () => ({ useRoleMutations: () => ({ update: { mutate: state.update, isPending: false }, remove: { mutate: state.remove, isPending: false } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const catalog: RoleCatalog = {
  modules: [{ key: 'leave', label: 'Leave' }],
  actions: [{ key: 'view', label: 'View' }, { key: 'create', label: 'Create' }],
  features: [{ module: 'leave', submodule: 'Holidays', feature: 'holiday', label: 'Holidays', actions: ['view', 'create'] }],
  scopes: ['own', 'all'], field_groups: ['personal', 'sensitive'],
};
const role: Role = {
  id: 4, key: 'recruiter', name: 'Recruiter', description: 'Hires people', parent_role_id: null, auto_rule: null, grants_all: false, is_system: false, user_count: 0,
  grants: { 'leave.holiday.view': 'all' }, fields: { personal: 'view', sensitive: 'hidden' }, edit_block: null,
};
const show = (patch: Partial<Role> = {}) => render(<RoleEditor role={{ ...role, ...patch }} roles={[role]} catalog={catalog} onDeleted={vi.fn()} />);
beforeEach(() => vi.clearAllMocks());

describe('Role editor', () => {
  it('opens on the role, with Save and Discard off until something changes', () => {
    show();
    expect(screen.getByLabelText(/Role name/)).toHaveValue('Recruiter');
    expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled();
  });

  it('a changed name and a granted action are saved together with the fields', async () => {
    show();
    await userEvent.clear(screen.getByLabelText(/Role name/));
    await userEvent.type(screen.getByLabelText(/Role name/), '  Talent partner ');
    await userEvent.selectOptions(screen.getByLabelText('Holidays: Create'), 'own');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.update).toHaveBeenCalledWith(
      { id: 4, input: { name: 'Talent partner', description: 'Hires people', grants: [{ key: 'leave.holiday.view', scope: 'all' }, { key: 'leave.holiday.create', scope: 'own' }], fields: { personal: 'view', sensitive: 'hidden' } } },
      expect.anything(),
    );
  });

  it('changing a field group is saved, and "Discard" puts everything back', async () => {
    show();
    await userEvent.selectOptions(screen.getByLabelText(/Bank details/), 'view');
    expect(screen.getByRole('button', { name: /Save/ })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByLabelText(/Bank details/)).toHaveValue('hidden');
    expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled();
  });

  it('removing a grant sends the role without it', async () => {
    show();
    await userEvent.selectOptions(screen.getByLabelText('Holidays: View'), '');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.update.mock.calls[0]?.[0].input.grants).toEqual([]);
  });

  it('shows the server’s message under the name', async () => {
    state.update.mockImplementation((_body: unknown, options: { onError: (error: Error) => void }) => options.onError(new ApiError('Could not save', 422, { name: 'A role with this name exists' })));
    show();
    await userEvent.type(screen.getByLabelText(/Role name/), 'x');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(await screen.findByText('A role with this name exists')).toBeInTheDocument();
  });

  it('a role the viewer cannot edit is read only, with no Save', () => {
    show({ edit_block: 'Only the Super Admin can change this role.' });
    expect(screen.getByLabelText(/Role name/)).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
  });
});
