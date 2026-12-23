import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RoleEditor } from '@/modules/settings/submodules/roles/components/RoleEditor';
import type { Role, RoleCatalog } from '@/modules/settings/submodules/roles/types/role.types';

const state = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn(), viewer: { scopeOf: ((_key: string) => 'all') as (key: string) => string | null, isSuperAdmin: true } }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ ...state.viewer, fields: { personal: 'edit', sensitive: 'edit' } }),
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
beforeEach(() => { vi.clearAllMocks(); state.viewer = { scopeOf: () => 'all', isSuperAdmin: true }; });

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
    expect(screen.getByLabelText('Description')).toBeDisabled();
    expect(screen.queryByLabelText(/Role name/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
  });

  it('a built-in role has no name field (the dropdown names it), and saving keeps its name', async () => {
    show({ is_system: true, name: 'Employee' });
    expect(screen.queryByLabelText(/Role name/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Description'), '.');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.update.mock.calls[0]?.[0].input).toMatchObject({ name: 'Employee', description: 'Hires people.' });
  });
});

describe('Role editor: a role built on another one', () => {
  const executive: Role = { ...role, id: 2, key: 'hr_executive', name: 'HR Executive', grants: { 'leave.holiday.view': 'all', 'leave.holiday.create': 'own' }, fields: { personal: 'edit', sensitive: 'edit' } };
  const manager: Role = { ...role, id: 3, key: 'hr_manager', name: 'HR Manager', parent_role_id: 2, grants: {}, fields: { personal: 'hidden', sensitive: 'hidden' } };
  const showManager = (patch: Partial<Role> = {}) => render(<RoleEditor role={{ ...manager, ...patch }} roles={[executive, manager]} catalog={catalog} onDeleted={vi.fn()} />);
  const scopes = ['Own', 'Direct reports', 'All reports', 'Department', 'Company', 'Everyone'];
  const optionsOf = (label: string) => scopes.map((name) => within(screen.getByLabelText(label)).getByRole<HTMLOptionElement>('option', { name }));

  it('the Super Admin can pick any scope, also at or below what the parent role gives', () => {
    showManager();
    expect(within(screen.getByLabelText('Holidays: View')).getByRole('option', { name: '↑ Everyone (inherited)' })).toBeInTheDocument();
    for (const option of [...optionsOf('Holidays: View'), ...optionsOf('Holidays: Create')]) expect(option).toBeEnabled();
  });

  it('a narrower scope than the inherited one is saved for this role, and the empty choice goes back to the parent', async () => {
    showManager();
    await userEvent.selectOptions(screen.getByLabelText('Holidays: View'), 'own');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.update.mock.calls[0]?.[0].input.grants).toEqual([{ key: 'leave.holiday.view', scope: 'own' }]);
    await userEvent.selectOptions(screen.getByLabelText('Holidays: View'), '');
    expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled();
  });

  it('shows what the nearest role above gives, not the widest one', () => {
    const top: Role = { ...role, id: 1, key: 'employee', name: 'Employee', grants: { 'leave.holiday.view': 'all' } };
    const middle: Role = { ...executive, parent_role_id: 1, grants: { 'leave.holiday.view': 'department' } };
    render(<RoleEditor role={manager} roles={[top, middle, manager]} catalog={catalog} onDeleted={vi.fn()} />);
    expect(within(screen.getByLabelText('Holidays: View')).getByRole('option', { name: '↑ Department (inherited)' })).toBeInTheDocument();
  });

  it('someone who is not the Super Admin still cannot hand out more than they hold', () => {
    state.viewer = { scopeOf: () => 'direct_reports', isSuperAdmin: false };
    showManager();
    expect(optionsOf('Holidays: View').map((option) => option.disabled)).toEqual([false, false, true, true, true, true]);
  });
});

describe('Role editor: finding a permission', () => {
  const bigCatalog: RoleCatalog = {
    modules: [{ key: 'leave', label: 'Leave' }, { key: 'recruitment', label: 'Recruitment' }],
    actions: [{ key: 'view', label: 'View' }, { key: 'create', label: 'Create' }],
    features: [
      { module: 'leave', submodule: 'Holidays', feature: 'holiday', label: 'Holidays', actions: ['view', 'create'] },
      { module: 'leave', submodule: 'Leave Types', feature: 'leave_type', label: 'Leave Types', actions: ['view', 'create'] },
      { module: 'recruitment', submodule: 'Candidates', feature: 'candidate', label: 'Candidates', actions: ['view', 'create'] },
      { module: 'recruitment', submodule: 'Skill Zone', feature: 'skill_zone', label: 'Skill Zone', actions: ['view'] },
    ],
    scopes: ['own', 'all'], field_groups: ['personal', 'sensitive'],
  };
  const showBig = () => render(<RoleEditor role={role} roles={[role]} catalog={bigCatalog} onDeleted={vi.fn()} />);
  // Modules start open and submodules closed: open them all so the rows can be looked for.
  const expandAll = () => userEvent.click(screen.getByRole('button', { name: /Expand all/ }));

  it('has a chip per module with how many of its permissions are granted, and "All modules"', () => {
    showBig();
    expect(screen.getByRole('tab', { name: 'All modules' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /^Leave\s*1\/4$/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Recruitment\s*0\/3$/ })).toBeInTheDocument();
  });

  it('a module chip shows only that module, opened, and All modules brings everything back', async () => {
    showBig();
    await userEvent.click(screen.getByRole('tab', { name: /^Recruitment/ }));
    expect(screen.getByLabelText('Candidates: View')).toBeInTheDocument();
    expect(screen.queryByLabelText('Holidays: View')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'All modules' }));
    await expandAll();
    expect(screen.getByLabelText('Holidays: View')).toBeInTheDocument();
  });

  it('searching by a module, submodule or feature name keeps only what matches', async () => {
    showBig();
    await userEvent.type(screen.getByRole('searchbox'), 'skill');
    expect(screen.getByLabelText('Skill Zone: View')).toBeInTheDocument();
    expect(screen.queryByLabelText('Candidates: View')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Holidays: View')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.type(screen.getByRole('searchbox'), 'leave');
    expect(screen.getByLabelText('Holidays: View')).toBeInTheDocument();
    expect(screen.getByLabelText('Leave Types: View')).toBeInTheDocument();
    expect(screen.queryByLabelText('Candidates: View')).not.toBeInTheDocument();
  });

  it('"Granted only" lists just the features this role has something in', async () => {
    showBig();
    await userEvent.click(screen.getByRole('switch', { name: 'Granted only' }));
    expect(screen.getByLabelText('Holidays: View')).toBeInTheDocument();
    expect(screen.queryByLabelText('Leave Types: View')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Candidates: View')).not.toBeInTheDocument();
  });

  it('says so when nothing matches, and Clear brings the list back', async () => {
    showBig();
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('No permission matches "zzz"')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(screen.getByRole('tab', { name: 'All modules' })).toHaveAttribute('aria-selected', 'true');
    await expandAll();
    expect(screen.getByLabelText('Holidays: View')).toBeInTheDocument();
  });

  it('searching never changes the role: a grant made, then hidden by a search, is still saved', async () => {
    showBig();
    await expandAll();
    await userEvent.selectOptions(screen.getByLabelText('Candidates: Create'), 'own');
    await userEvent.type(screen.getByRole('searchbox'), 'holiday');
    expect(screen.queryByLabelText('Candidates: Create')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.update.mock.calls[0]?.[0].input.grants).toEqual([{ key: 'leave.holiday.view', scope: 'all' }, { key: 'recruitment.candidate.create', scope: 'own' }]);
  });

  it('every permission dropdown ends in "No access" (the way back from a grant), and choosing it removes the grant', async () => {
    show();
    const select = screen.getByRole('combobox', { name: 'Holidays: View' });
    expect(within(select).getByRole('option', { name: '— No access' })).toBeInTheDocument();
    await userEvent.selectOptions(select, '');
    expect(select).toHaveValue('');
    expect(screen.getByRole('button', { name: /Save/ })).toBeEnabled();
  });
});

