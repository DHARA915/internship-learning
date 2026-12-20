import { fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { ProjectFormDialog } from '@/modules/project/submodules/projects/components/ProjectFormDialog';
import type { Project } from '@/modules/project';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjectMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const onClose = vi.fn();
const PROJECT: Project = {
  id: 1, title: 'Website Redesign', description: 'Refresh the site', start_date: '2027-02-01', end_date: '2027-04-01',
  status: 'ongoing', manager_ids: [3], member_ids: [8], member_count: 2, created_at: '',
};

beforeEach(() => vi.clearAllMocks());

describe('Create project', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<ProjectFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the exact payload for a plain title', async () => {
    render(<ProjectFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Website Redesign');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      title: 'Website Redesign', description: null, start_date: null, end_date: null, status: 'ongoing', manager_ids: [], member_ids: [],
    }, expect.anything());
  });

  it('refuses an end date before the start date', async () => {
    render(<ProjectFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Website Redesign');
    fireEvent.change(screen.getByLabelText(/Start Date/), { target: { value: '2027-05-01' } });
    fireEvent.change(screen.getByLabelText(/End Date/), { target: { value: '2027-04-01' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/before the start date/)).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { title: 'Use at most 150 characters' })));
    render(<ProjectFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Use at most 150 characters')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('offers Managers and Members pickers', () => {
    render(<ProjectFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(screen.getByText('Managers')).toBeInTheDocument();
    expect(screen.getByText('Members')).toBeInTheDocument();
  });
});

describe('Edit project', () => {
  it('opens filled in and sends the full payload', async () => {
    render(<ProjectFormDialog target={{ mode: 'edit', project: PROJECT }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Website Redesign');
    expect(screen.getByLabelText(/Description/)).toHaveValue('Refresh the site');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { title: 'Website Redesign', description: 'Refresh the site', start_date: '2027-02-01', end_date: '2027-04-01', status: 'ongoing', manager_ids: [3], member_ids: [8] },
    }, expect.anything());
  });
});
