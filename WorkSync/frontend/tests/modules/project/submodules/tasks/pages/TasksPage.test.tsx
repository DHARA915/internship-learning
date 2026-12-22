import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TasksPage from '@/modules/project/submodules/tasks/pages/TasksPage';
import type { Task } from '@/modules/project/submodules/tasks/types/task.types';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, isSuperAdmin: false, employeeId: 7 as number | null, rows: [] as Task[], list: vi.fn(), remove: vi.fn(), moveStatus: vi.fn(), live: vi.fn(), usage: undefined as unknown, subtasks: [] as unknown[],
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, isSuperAdmin: state.isSuperAdmin, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useTasks: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useTaskMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false },
    moveStatus: { mutate: state.moveStatus, isPending: false },
  }),
  useTaskUsage: () => ({ data: state.usage, isPending: false }),
  useSubtasks: () => ({ data: state.subtasks, isPending: false, isError: false, refetch: vi.fn() }),
  useSubtaskMutations: () => ({ add: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({ data: { data: [{ id: 9, title: 'Website Redesign', manager_ids: [7], member_ids: [3], can: { edit: true, delete: true } }], total: 1, page: 1, per_page: 100 } }),
  useProjectMemberCandidates: () => [{ id: 3, name: 'Priya Rao' }, { id: 7, name: 'Daniel Nguyen' }],
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const task = (patch: object = {}): Task => ({
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design the homepage', description: null, status: 'todo', priority: 'medium',
  assignee_id: null, assignee_name: null, due_date: null, subtask_count: 0, subtask_done_count: 0, created_at: '2027-02-01T09:00:00Z',
  can: { edit: true, delete: true }, ...patch,
});
const MANAGER = { 'project.task.view': 'all', 'project.task.edit': 'all', 'project.task.delete': 'all', 'project.project.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.isSuperAdmin = false;
  state.rows = [task(), task({ id: 2, title: 'Rebuild the careers page', status: 'in_progress', priority: 'high' })];
  state.subtasks = [];
  state.usage = { record_label: 'Design the homepage', blocked: [], related: [{ key: 'subtasks', label: 'Subtasks', count: 0 }] };
});

describe('Tasks list', () => {
  it('shows every task with the project it belongs to', () => {
    render(<TasksPage />);
    const row = screen.getByText('Design the homepage').closest('tr')!;
    expect(within(row).getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.getByText('Rebuild the careers page')).toBeInTheDocument();
  });

  it('follows the project live topic', () => {
    render(<TasksPage />);
    expect(state.live).toHaveBeenCalledWith('project', ['project'], true);
  });

  it('has Create Task only on the Team Tasks tab, and only with the create permission', async () => {
    state.grants = { ...MANAGER, 'project.task.view': 'own' };
    const { unmount } = render(<TasksPage />);
    expect(screen.queryByRole('tab', { name: /Team Tasks/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Task/ })).not.toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'project.task.create': 'own' };
    render(<TasksPage />);
    expect(screen.queryByRole('button', { name: /Create Task/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Team Tasks/ }));
    expect(screen.getByRole('button', { name: /Create Task/ })).toBeInTheDocument();
  });

  it('whoever may view every task has the Team Tasks tab, but no Create Task without that permission', async () => {
    render(<TasksPage />); // view "all", no create
    await userEvent.click(screen.getByRole('tab', { name: /Team Tasks/ }));
    expect(screen.queryByRole('button', { name: /Create Task/ })).not.toBeInTheDocument();
  });

  it('asks the server for "own" by default, and "team" once the Team Tasks tab is chosen', async () => {
    state.grants = { ...MANAGER, 'project.task.create': 'own' };
    render(<TasksPage />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: /Team Tasks/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('the Filter drawer has no Assignee field on My Tasks', async () => {
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('button', { name: /Filter/ }));
    expect(screen.queryByRole('combobox', { name: 'Assignee' })).not.toBeInTheDocument();
  });

  it('the Filter drawer\'s Assignee field, on Team Tasks, offers only the managed project\'s members', async () => {
    state.grants = { ...MANAGER, 'project.task.create': 'own' };
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('tab', { name: /Team Tasks/ }));
    await userEvent.click(screen.getByRole('button', { name: /Filter/ }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Assignee' }));
    expect(await screen.findByRole('option', { name: 'Priya Rao' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Daniel Nguyen' })).toBeInTheDocument();
  });

  it('the Super Admin has no tab split and sees Create Task without needing one', () => {
    state.grants = { ...MANAGER, 'project.task.create': 'all' };
    state.isSuperAdmin = true;
    render(<TasksPage />);
    expect(screen.queryByRole('tab', { name: /Team Tasks/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Task/ })).toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
  });

  it('a viewer with only the view key has no Edit or Delete', () => {
    state.grants = { 'project.task.view': 'all', 'project.project.view': 'all' };
    render(<TasksPage />);
    expect(screen.getByText('Design the homepage')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('My Tasks: a task assigned to the viewer has no Edit or Delete, in the row or its window, only its status', async () => {
    state.rows = [task({ assignee_id: 7, assignee_name: 'Daniel Nguyen', can: { edit: false, delete: false } })]; // what the server answers, even to the project's manager
    render(<TasksPage />);
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Status/ })).toBeEnabled();
    await userEvent.click(screen.getByText('Design the homepage'));
    const dialog = screen.getByRole('dialog', { name: 'Design the homepage' });
    expect(within(dialog).queryByRole('button', { name: /^(Edit|Delete|Add Subtask)/ })).not.toBeInTheDocument();
  });

  it('the status quick filters ask the server, and a second click clears them', async () => {
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('button', { name: 'In Progress' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'in_progress' }));
    await userEvent.click(screen.getByRole('button', { name: 'In Progress' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('changing the status dropdown asks for confirmation before saving, without opening the row\'s detail window', async () => {
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Status of Design the homepage' }));
    await userEvent.click(await screen.findByRole('option', { name: 'In Progress' }));
    expect(state.moveStatus).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Design the homepage' })).not.toBeInTheDocument();
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Design the homepage');
    await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(state.moveStatus).toHaveBeenCalledWith({ id: 1, status: 'in_progress' }, expect.anything());
  });

  it('the status dropdown is disabled without the edit key', () => {
    state.grants = { 'project.task.view': 'all', 'project.project.view': 'all' };
    render(<TasksPage />);
    expect(screen.getByRole('combobox', { name: 'Status of Design the homepage' })).toBeDisabled();
  });

  it('only the task\'s own assignee may change its status — not the project\'s manager', () => {
    state.rows = [task({ assignee_id: 3 })];
    state.employeeId = 7; // the signed-in manager, not the assignee
    render(<TasksPage />);
    expect(screen.getByRole('combobox', { name: 'Status of Design the homepage' })).toBeDisabled();
  });

  it('the task\'s own assignee may change its status, even without being the project\'s manager', () => {
    state.rows = [task({ assignee_id: 7 })];
    state.employeeId = 7;
    render(<TasksPage />);
    expect(screen.getByRole('combobox', { name: 'Status of Design the homepage' })).toBeEnabled();
  });

  it('moving a task to Done is refused client-side while a subtask is still unchecked', async () => {
    const { toast } = await import('sonner');
    state.rows = [task({ assignee_id: 7, subtask_count: 2, subtask_done_count: 1 })];
    state.employeeId = 7;
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Status of Design the homepage' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Done' }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/subtask/i));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(state.moveStatus).not.toHaveBeenCalled();
  });

  it('Delete names the task and deletes it once confirmed', async () => {
    render(<TasksPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Design the homepage' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Design the homepage');
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('clicking a row opens the details window with its subtasks panel', async () => {
    render(<TasksPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    const dialog = screen.getByRole('dialog', { name: 'Design the homepage' });
    expect(within(dialog).getByText('Subtasks (0/0)')).toBeInTheDocument();
  });
});
