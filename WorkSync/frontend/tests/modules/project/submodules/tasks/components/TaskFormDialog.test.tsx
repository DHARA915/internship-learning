import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { TaskFormDialog } from '@/modules/project/submodules/tasks/components/TaskFormDialog';
import type { Task } from '@/modules/project';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), employeeId: null as number | null }));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useTaskMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({
    data: {
      data: [
        { id: 9, title: 'Website Redesign', status: 'ongoing', manager_ids: [7], member_ids: [3], can: { edit: true, delete: true } },
        { id: 12, title: 'Mobile App Launch', status: 'ongoing', manager_ids: [99], member_ids: [], can: { edit: false, delete: false } },
        { id: 13, title: 'Office Move', status: 'on_hold', manager_ids: [7], member_ids: [], can: { edit: true, delete: true } },
        { id: 14, title: 'Old Intranet', status: 'completed', manager_ids: [7], member_ids: [], can: { edit: true, delete: true } },
        { id: 15, title: 'Legacy CRM', status: 'cancelled', manager_ids: [7], member_ids: [], can: { edit: true, delete: true } },
      ],
      total: 5, page: 1, per_page: 100,
    },
    isPending: false,
  }),
  useProject: (id: number | null) => ({
    data: id === 9 ? { id: 9, manager_ids: [7], member_ids: [3] } : id === 12 ? { id: 12, manager_ids: [99], member_ids: [] } : undefined,
  }),
  useProjectMemberCandidates: () => [{ id: 3, name: 'Priya Rao' }, { id: 7, name: 'Daniel Nguyen' }],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const onClose = vi.fn();
const TASK: Task = {
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design the homepage', description: 'New layout', status: 'todo', priority: 'medium',
  assignee_id: 3, assignee_name: 'Priya Rao', due_date: '2027-03-01', subtask_count: 0, subtask_done_count: 0, created_at: '', can: { edit: true, delete: true },
};

beforeEach(() => { vi.clearAllMocks(); state.employeeId = null; });

describe('Create task', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(await screen.findByText('Choose the project this task belongs to')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('only offers projects this person manages', async () => {
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    expect(await screen.findByRole('option', { name: 'Website Redesign' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Mobile App Launch' })).not.toBeInTheDocument();
  });

  it('does not offer a completed or cancelled project; one on hold still takes tasks', async () => {
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    expect(await screen.findByRole('option', { name: 'Office Move' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old Intranet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Legacy CRM' })).not.toBeInTheDocument();
  });

  it('offers only that project\'s own members as assignee, and sends the exact payload', async () => {
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Design the homepage');
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Website Redesign' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Assignee/ }));
    expect(await screen.findByRole('option', { name: 'Priya Rao' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      project_id: 9, title: 'Design the homepage', description: null, status: 'todo', priority: 'medium', assignee_id: null, due_date: null,
    }, expect.anything());
  });

  it('the project\'s own manager is never offered as their own task\'s assignee', async () => {
    state.employeeId = 7;
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Website Redesign' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Assignee/ }));
    expect(await screen.findByRole('option', { name: 'Priya Rao' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Daniel Nguyen' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { title: 'Use at most 150 characters' })));
    render(<TaskFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'X');
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Website Redesign' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Use at most 150 characters')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit task', () => {
  it('opens filled in, shows the project read-only, never offers a Status field, and sends the full payload', async () => {
    render(<TaskFormDialog target={{ mode: 'edit', task: TASK }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Design the homepage');
    expect(screen.getByLabelText(/Project/)).toHaveValue('Website Redesign');
    expect(screen.getByLabelText(/Project/)).toBeDisabled();
    // Standard practice: the manager edits the task's fields here, but moving its status is the assignee's job, done elsewhere.
    expect(screen.queryByLabelText(/Status/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { title: 'Design the homepage', description: 'New layout', priority: 'medium', assignee_id: 3, due_date: '2027-03-01' },
    }, expect.anything());
  });

  it('never sends the project id', async () => {
    render(<TaskFormDialog target={{ mode: 'edit', task: TASK }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update.mock.calls[0]![0].body).not.toHaveProperty('project_id');
  });
});
