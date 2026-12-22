import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BoardPage from '@/modules/project/submodules/board/pages/BoardPage';
import type { Task } from '@/modules/project/submodules/tasks/types/task.types';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, isSuperAdmin: false, employeeId: 7 as number | null, projects: [] as unknown[], tasks: [] as Task[], taskProjectId: null as number | null, taskView: null as string | null,
  moveStatus: vi.fn(), remove: vi.fn(), live: vi.fn(), usage: undefined as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, isSuperAdmin: state.isSuperAdmin, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({ data: { data: state.projects, total: state.projects.length, page: 1, per_page: 100 }, isPending: false }),
}));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useTasks: (params: { project_id?: number; view?: string }) => {
    state.taskProjectId = params.project_id ?? null;
    state.taskView = params.view ?? null;
    return { data: { data: state.tasks, total: state.tasks.length, page: 1, per_page: 100 }, isPending: false, isError: false, refetch: vi.fn() };
  },
  useTaskMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, moveStatus: { mutate: state.moveStatus, isPending: false }, remove: { mutate: state.remove, isPending: false } }),
  useTaskUsage: () => ({ data: state.usage, isPending: false }),
  useSubtasks: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useSubtaskMutations: () => ({ add: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const task = (patch: object = {}): Task => ({
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design the homepage', description: null, status: 'todo', priority: 'medium',
  assignee_id: null, assignee_name: null, due_date: null, subtask_count: 0, subtask_done_count: 0, created_at: '',
  can: { edit: true, delete: true }, ...patch,
});
const MANAGER = { 'project.task.view': 'all', 'project.task.edit': 'all', 'project.task.delete': 'all', 'project.project.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.isSuperAdmin = false;
  state.employeeId = 7;
  state.projects = [{ id: 9, title: 'Website Redesign', can: { edit: true, delete: true } }, { id: 12, title: 'Mobile App Launch', can: { edit: true, delete: true } }];
  state.tasks = [task(), task({ id: 2, title: 'Rebuild the careers page', status: 'in_progress' }), task({ id: 3, title: 'Write the launch announcement', status: 'done' })];
  state.usage = { record_label: 'Design the homepage', blocked: [], related: [{ key: 'subtasks', label: 'Subtasks', count: 0 }] };
});

describe('BoardPage', () => {
  it('follows the project live topic', () => {
    render(<BoardPage />);
    expect(state.live).toHaveBeenCalledWith('project', ['project']);
  });

  it('auto-selects the first project and shows its tasks in the matching columns', () => {
    render(<BoardPage />);
    expect(state.taskProjectId).toBe(9);
    expect(screen.getByText('Design the homepage')).toBeInTheDocument();
    expect(screen.getByText('Rebuild the careers page')).toBeInTheDocument();
    expect(screen.getByText('Write the launch announcement')).toBeInTheDocument();
  });

  it('switching the picker loads that project\'s tasks', async () => {
    render(<BoardPage />);
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mobile App Launch' }));
    expect(state.taskProjectId).toBe(12);
  });

  it('asks for the "team" view and shows "You manage this project" when the viewer manages the selected project', () => {
    render(<BoardPage />);
    expect(state.taskView).toBe('team');
    expect(screen.getByText('You manage this project')).toBeInTheDocument();
  });

  it('asks for the "own" view and shows "Your tasks only" for a project the viewer only belongs to', () => {
    state.projects = [{ id: 9, title: 'Website Redesign', can: { edit: false, delete: false } }];
    state.grants = { ...state.grants, 'project.task.view': 'own' };
    render(<BoardPage />);
    expect(state.taskView).toBe('own');
    expect(screen.getByText('Your tasks only')).toBeInTheDocument();
  });

  it('HR, who may view every task, still sees the whole board of a project they do not manage', () => {
    state.projects = [{ id: 9, title: 'Website Redesign', can: { edit: false, delete: false } }];
    state.grants = { ...state.grants, 'project.task.view': 'all' };
    render(<BoardPage />);
    expect(state.taskView).toBe('team');
  });

  it('searches a column\'s own tasks by title', async () => {
    render(<BoardPage />);
    const todoSearch = screen.getAllByPlaceholderText(/^Search/)[0]!;
    await userEvent.type(todoSearch, 'homepage');
    expect(screen.getByText('Design the homepage')).toBeInTheDocument();
  });

  it('shows an empty state when there is no project to show a board for', () => {
    state.projects = [];
    render(<BoardPage />);
    expect(screen.getByText('No project to show a board for yet.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Project/ })).not.toBeInTheDocument();
  });

  it('without the edit key, cards cannot be dragged', () => {
    state.grants = { 'project.task.view': 'all', 'project.project.view': 'all' };
    render(<BoardPage />);
    expect(document.querySelectorAll('[aria-roledescription="draggable"]').length).toBe(0);
  });

  it('with the edit key, cards can be dragged', () => {
    render(<BoardPage />);
    expect(document.querySelectorAll('[aria-roledescription="draggable"]').length).toBeGreaterThan(0);
  });

  it('only the task\'s own assignee can drag its card — not the project\'s manager', () => {
    // The project's manager (employee 7) manages this project but is assigned none of its tasks.
    state.tasks = [task({ assignee_id: 3 }), task({ id: 2, title: 'My own task', assignee_id: 7, status: 'in_progress' })];
    render(<BoardPage />);
    const ownCard = screen.getByText('My own task').closest('[aria-roledescription="draggable"]');
    const othersCard = screen.getByText('Design the homepage').closest('[aria-roledescription="draggable"]');
    expect(ownCard).not.toBeNull();
    expect(othersCard).toBeNull();
  });

  it('moving a task to Done is refused client-side while a subtask is still unchecked', async () => {
    const { toast } = await import('sonner');
    state.tasks = [task({ assignee_id: 7, status: 'review', subtask_count: 2, subtask_done_count: 1 })];
    render(<BoardPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    await userEvent.click(screen.getByRole('button', { name: 'Move to Done' }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/subtask/i));
    expect(state.moveStatus).not.toHaveBeenCalled();
  });

  it('clicking a card opens its details with a "Move to" action for the next column', async () => {
    render(<BoardPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    const dialog = screen.getByRole('dialog', { name: 'Design the homepage' });
    expect(dialog).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move to In Progress' }));
    expect(state.moveStatus).toHaveBeenCalledWith({ id: 1, status: 'in_progress' }, expect.anything());
  });

  it('the last column\'s tasks have no "Move to" action', async () => {
    render(<BoardPage />);
    await userEvent.click(screen.getByText('Write the launch announcement'));
    expect(await screen.findByRole('dialog', { name: 'Write the launch announcement' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Move to/ })).not.toBeInTheDocument();
  });

  it('shows Edit and Delete only with their own permission keys', async () => {
    state.grants = { 'project.task.view': 'all', 'project.project.view': 'all' };
    render(<BoardPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('deletes a task once confirmed', async () => {
    render(<BoardPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });
});
