import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MilestonesPage from '@/modules/project/submodules/milestones/pages/MilestonesPage';
import type { Milestone } from '@/modules/project/submodules/milestones/types/milestone.types';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, isSuperAdmin: false, rows: [] as Milestone[], list: vi.fn(), remove: vi.fn(), live: vi.fn(), usage: undefined as unknown }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants, isSuperAdmin: state.isSuperAdmin }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/hooks/queries/project/useMilestones', () => ({
  useMilestones: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useMilestoneMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false } }),
  useMilestoneUsage: () => ({ data: state.usage, isPending: false }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({ data: { data: [{ id: 9, title: 'Website Redesign' }], total: 1, page: 1, per_page: 100 } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const milestone = (patch: object = {}): Milestone => ({
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design approved', description: null, due_date: null, status: 'pending',
  created_by: 5, created_at: '2027-02-01T09:00:00Z', can: { edit: true, delete: true }, ...patch,
});
const MANAGER = { 'project.milestone.view': 'all', 'project.milestone.edit': 'all', 'project.milestone.delete': 'all', 'project.project.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.isSuperAdmin = false;
  state.rows = [milestone(), milestone({ id: 2, title: 'Beta release', status: 'achieved' })];
  state.usage = { record_label: 'Design approved', blocked: [], related: [] };
});

describe('Milestones list', () => {
  it('shows every milestone with the project it belongs to', () => {
    render(<MilestonesPage />);
    const row = screen.getByText('Design approved').closest('tr')!;
    expect(within(row).getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.getByText('Beta release')).toBeInTheDocument();
  });

  it('follows the project live topic', () => {
    render(<MilestonesPage />);
    expect(state.live).toHaveBeenCalledWith('project', ['project'], true);
  });

  it('has Create Milestone only with the create permission', () => {
    const { unmount } = render(<MilestonesPage />);
    expect(screen.queryByRole('button', { name: /Create Milestone/ })).not.toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'project.milestone.create': 'all' };
    render(<MilestonesPage />);
    expect(screen.getByRole('button', { name: /Create Milestone/ })).toBeInTheDocument();
  });

  it('a viewer with only the view key has no Edit or Delete', () => {
    state.grants = { 'project.milestone.view': 'all', 'project.project.view': 'all' };
    render(<MilestonesPage />);
    expect(screen.getByText('Design approved')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('the status quick filters ask the server, and a second click clears them', async () => {
    render(<MilestonesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Achieved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'achieved' }));
    await userEvent.click(screen.getByRole('button', { name: 'Achieved' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('Delete names the milestone and deletes it once confirmed', async () => {
    render(<MilestonesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Design approved' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Design approved');
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('clicking a row opens the details window', async () => {
    render(<MilestonesPage />);
    await userEvent.click(screen.getByText('Design approved'));
    const dialog = screen.getByRole('dialog', { name: 'Design approved' });
    expect(within(dialog).getByText('Pending')).toBeInTheDocument();
  });

  it('a project manager gets a Team Milestones tab, asking the server for "team" once chosen', async () => {
    state.grants = { ...MANAGER, 'project.project.create': 'own' };
    render(<MilestonesPage />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: /Team Milestones/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('the Super Admin has no tab split', () => {
    state.grants = { ...MANAGER, 'project.project.create': 'all' };
    state.isSuperAdmin = true;
    render(<MilestonesPage />);
    expect(screen.queryByRole('tab', { name: /Team Milestones/ })).not.toBeInTheDocument();
  });
});
