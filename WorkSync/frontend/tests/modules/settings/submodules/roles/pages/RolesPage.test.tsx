import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RolesPage from '@/modules/settings/submodules/roles/pages/RolesPage';
import type { Role, RoleCatalog } from '@/modules/settings/submodules/roles/types/role.types';

const catalog: RoleCatalog = {
  modules: [{ key: 'leave', label: 'Leave' }],
  actions: [{ key: 'view', label: 'View' }],
  features: [{ module: 'leave', submodule: 'Holidays', feature: 'holiday', label: 'Holidays', actions: ['view'] }],
  scopes: ['own', 'all'], field_groups: ['personal', 'sensitive'],
};
const role = (patch: Partial<Role>): Role => ({
  id: 1, key: 'a', name: 'HR Manager', description: 'Heads HR', parent_role_id: null, auto_rule: null, grants_all: false, is_system: true, user_count: 2,
  grants: {}, fields: { personal: 'view', sensitive: 'hidden' }, edit_block: null, ...patch,
});
const state = vi.hoisted(() => ({ roles: [] as unknown[] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: () => true, scopeOf: () => 'all', isSuperAdmin: true, fields: { personal: 'edit', sensitive: 'edit' } }),
}));
vi.mock('@/hooks/queries/settings/useRoles', () => ({
  useRoles: () => ({ data: { data: state.roles, catalog }, isPending: false, isError: false, refetch: vi.fn() }),
  useRoleMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));

describe('Roles & permissions page', () => {
  it('picks the role from a dropdown (no side list), showing its logins, and switching shows that role\'s permissions', async () => {
    state.roles = [role({ id: 1, name: 'HR Manager', user_count: 2 }), role({ id: 2, key: 'b', name: 'Employee', auto_rule: 'all_users', description: 'Everyone', grants: { 'leave.holiday.view': 'own' } })];
    render(<RolesPage />);
    expect(screen.queryByRole('navigation', { name: 'Roles' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'HR Manager' })).toBeInTheDocument();
    expect(screen.getByText('2 active logins')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Employee' }));
    expect(screen.getByRole('heading', { name: 'Employee' })).toBeInTheDocument();
    // An automatic role has no logins of its own to count, so nothing stands beside the dropdown.
    expect(screen.queryByText('Given automatically')).not.toBeInTheDocument();
    expect(screen.queryByText(/active login/)).not.toBeInTheDocument();
  });

  it('every module has its own table whose header (module and action names) is sticky under the app header', () => {
    state.roles = [role({})];
    render(<RolesPage />);
    const header = screen.getAllByRole('columnheader', { name: 'View' })[0]!.closest('thead')!;
    expect(header).toHaveClass('sticky', 'top-[75px]');
  });

  it('keeps the permission search when another role is chosen', async () => {
    state.roles = [role({ id: 1, name: 'HR Manager' }), role({ id: 2, key: 'b', name: 'Employee' })];
    render(<RolesPage />);
    await userEvent.type(screen.getByPlaceholderText(/Search module, submodule or permission/), 'holi');
    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Employee' }));
    expect(screen.getByRole('heading', { name: 'Employee' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search module, submodule or permission/)).toHaveValue('holi');
  });
});
