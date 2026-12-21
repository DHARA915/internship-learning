import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectsPage from '@/modules/project/submodules/projects/pages/ProjectsPage';
import type { Project } from '@/modules/project/submodules/projects/types/project.types';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as Project[], list: vi.fn(), remove: vi.fn(), live: vi.fn(), usage: undefined as unknown }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useProjectMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false } }),
  useProjectUsage: () => ({ data: state.usage, isPending: false }),
  useProjectMemberCandidates: () => [],
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const project = (patch: object = {}): Project => ({
  id: 1, title: 'Website Redesign', description: null, start_date: null, end_date: null, status: 'ongoing', manager_ids: [], member_ids: [], member_count: 0, created_at: '2027-01-16T09:00:00Z',
  can: { edit: true, delete: true }, ...patch,
});
const MANAGER = { 'project.project.view': 'all', 'project.project.edit': 'all', 'project.project.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = [project(), project({ id: 2, title: 'Mobile App Launch', status: 'on_hold' })];
  state.usage = { record_label: 'Website Redesign', blocked: [], related: [{ key: 'members', label: 'Members', count: 0 }] };
});

describe('Projects list', () => {
  it('shows every project the viewer may see', () => {
    render(<ProjectsPage />);
    expect(screen.getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.getByText('Mobile App Launch')).toBeInTheDocument();
  });

  it('follows the project live topic', () => {
    render(<ProjectsPage />);
    expect(state.live).toHaveBeenCalledWith('project', ['project'], true);
  });

  it('has one list for everyone — no "Team" tab, whatever the viewer\'s rights', () => {
    render(<ProjectsPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText('Team')).not.toBeInTheDocument();
  });

  it('has Create Project only with the create permission', () => {
    const { unmount } = render(<ProjectsPage />);
    expect(screen.queryByRole('button', { name: /Create Project/ })).not.toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'project.project.create': 'all' };
    render(<ProjectsPage />);
    expect(screen.getByRole('button', { name: /Create Project/ })).toBeInTheDocument();
  });

  it('a viewer with only the view key has no Edit or Delete', () => {
    state.grants = { 'project.project.view': 'all' };
    render(<ProjectsPage />);
    expect(screen.getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('the status quick filters ask the server, and a second click clears them', async () => {
    render(<ProjectsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'On Hold' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'on_hold' }));
    await userEvent.click(screen.getByRole('button', { name: 'On Hold' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('Delete names the project and deletes it once confirmed', async () => {
    render(<ProjectsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Website Redesign' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Website Redesign');
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('clicking a row opens the details window', async () => {
    render(<ProjectsPage />);
    await userEvent.click(screen.getByText('Website Redesign'));
    const dialog = screen.getByRole('dialog', { name: 'Website Redesign' });
    expect(within(dialog).getByText('Ongoing')).toBeInTheDocument();
  });

  it('shows the project\'s members in the details window', async () => {
    state.rows = [project({ member_ids: [3, 8] })];
    render(<ProjectsPage />);
    await userEvent.click(screen.getByText('Website Redesign'));
    const dialog = screen.getByRole('dialog', { name: 'Website Redesign' });
    expect(within(dialog).getByText('#3, #8')).toBeInTheDocument();
  });
});

describe('Projects list: embedded in an Employee profile', () => {
  it('asks the server for that one employee\'s projects, and shows no Create, Edit or Delete even with full rights', () => {
    render(<ProjectsPage employeeId={9} />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ employee_id: 9 }));
    expect(screen.getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Project/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });
});
