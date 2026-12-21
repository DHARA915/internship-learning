import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { MilestoneFormDialog } from '@/modules/project/submodules/milestones/components/MilestoneFormDialog';
import type { Milestone } from '@/modules/project';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/project/useMilestones', () => ({
  useMilestoneMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({
    data: {
      data: [
        { id: 9, title: 'Website Redesign', can: { edit: true, delete: true } },
        { id: 12, title: 'Mobile App Launch', can: { edit: false, delete: false } },
      ],
      total: 2, page: 1, per_page: 100,
    },
    isPending: false,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const onClose = vi.fn();
const MILESTONE: Milestone = {
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design approved', description: 'Signed off by the design lead', due_date: '2027-03-01',
  status: 'pending', created_by: 5, created_at: '', can: { edit: true, delete: true },
};

beforeEach(() => vi.clearAllMocks());

describe('Create milestone', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<MilestoneFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(await screen.findByText('Choose the project this milestone belongs to')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('offers only the projects the viewer manages, and sends the exact payload', async () => {
    render(<MilestoneFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Beta release');
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    expect(await screen.findByRole('option', { name: 'Website Redesign' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Mobile App Launch' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Website Redesign' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ project_id: 9, title: 'Beta release', description: null, due_date: null, status: 'pending' }, expect.anything());
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { title: 'Use at most 150 characters' })));
    render(<MilestoneFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'X');
    await userEvent.click(screen.getByRole('combobox', { name: /Project/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Website Redesign' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Use at most 150 characters')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit milestone', () => {
  it('opens filled in, shows the project read-only, and sends the full payload', async () => {
    render(<MilestoneFormDialog target={{ mode: 'edit', milestone: MILESTONE }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Design approved');
    expect(screen.getByLabelText(/Project/)).toHaveValue('Website Redesign');
    expect(screen.getByLabelText(/Project/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { title: 'Design approved', description: 'Signed off by the design lead', due_date: '2027-03-01', status: 'pending' },
    }, expect.anything());
  });

  it('never sends the project id', async () => {
    render(<MilestoneFormDialog target={{ mode: 'edit', milestone: MILESTONE }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update.mock.calls[0]![0].body).not.toHaveProperty('project_id');
  });
});
