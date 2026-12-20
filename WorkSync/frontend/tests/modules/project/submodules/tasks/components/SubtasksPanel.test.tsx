import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubtasksPanel } from '@/modules/project/submodules/tasks/components/SubtasksPanel';
import type { Subtask } from '@/modules/project';

const state = vi.hoisted(() => ({ rows: [] as Subtask[], add: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useSubtasks: () => ({ data: state.rows, isPending: false, isError: false, refetch: vi.fn() }),
  useSubtaskMutations: () => ({
    add: { mutate: state.add, mutateAsync: state.add, isPending: false }, update: { mutate: state.update, isPending: false }, remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const subtask = (patch: object = {}): Subtask => ({ id: 1, task_id: 1, title: 'Wireframe the layout', is_done: false, created_at: '', ...patch });

beforeEach(() => { vi.clearAllMocks(); state.rows = [subtask(), subtask({ id: 2, title: 'Pick the hero image', is_done: true })]; });

describe('Subtasks panel', () => {
  it('shows the checklist with its done count', () => {
    render(<SubtasksPanel taskId={1} canToggle canManage />);
    expect(screen.getByText('Subtasks (1/2)')).toBeInTheDocument();
    expect(screen.getByText('Wireframe the layout')).toBeInTheDocument();
  });

  it('ticking a subtask toggles it done', async () => {
    render(<SubtasksPanel taskId={1} canToggle canManage />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Mark "Wireframe the layout" done/ }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { is_done: true } }, expect.anything());
  });

  it('Add Subtask opens the form and adds it', async () => {
    render(<SubtasksPanel taskId={1} canToggle canManage />);
    await userEvent.click(screen.getByRole('button', { name: /Add Subtask/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Subtask' });
    await userEvent.type(screen.getByLabelText(/Title/), 'Review with the design lead');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.add).toHaveBeenCalledWith('Review with the design lead');
    expect(dialog).not.toBeVisible();
  });

  it('deletes a subtask once confirmed', async () => {
    render(<SubtasksPanel taskId={1} canToggle canManage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Wireframe the layout' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('without canToggle or canManage, the checkboxes are read-only and there is no Add or Delete', () => {
    render(<SubtasksPanel taskId={1} canToggle={false} canManage={false} />);
    for (const checkbox of screen.getAllByRole('checkbox')) expect(checkbox).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Add Subtask/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });

  it('the task\'s own assignee (canToggle, not canManage) ticks a step but cannot add or delete one', async () => {
    render(<SubtasksPanel taskId={1} canToggle canManage={false} />);
    const checkbox = screen.getByRole('checkbox', { name: /Mark "Wireframe the layout" done/ });
    expect(checkbox).toBeEnabled();
    await userEvent.click(checkbox);
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { is_done: true } }, expect.anything());
    expect(screen.queryByRole('button', { name: /Add Subtask/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });
});
