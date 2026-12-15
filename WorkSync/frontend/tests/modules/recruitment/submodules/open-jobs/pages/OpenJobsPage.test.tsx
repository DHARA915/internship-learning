import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OpenJobsPage from '@/modules/recruitment/submodules/open-jobs/pages/OpenJobsPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), remove: vi.fn(), setPublished: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/recruitment/useOpenJobs', () => ({
  useOpenJobs: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useOpenJob: () => ({ data: undefined }),
  useOpenJobMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false },
    setPublished: { mutate: state.setPublished, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [{ id: 1, name: 'Engineering' }], jobPositions: [{ id: 2, name: 'Backend Developer', department_id: 1 }] } }),
  useCreateLookup: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const job = (patch: object = {}) => ({
  id: 5, title: 'Backend Engineer', code: 'JOB-0001', department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time', location: 'Remote', experience_min: 1, experience_max: 4, salary_min: null, salary_max: null, description: null, requirements: null,
  closing_date: '2027-03-01', status: 'open', is_published: false, published_at: null, created_at: '', ...patch,
});
const MANAGER = { 'recruitment.open_job.view': 'all', 'recruitment.open_job.create': 'all', 'recruitment.open_job.edit': 'all', 'recruitment.open_job.publish': 'all', 'recruitment.open_job.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = [job(), job({ id: 6, title: 'Product Designer', status: 'draft', is_published: false })];
});

describe('Open Jobs list', () => {
  it('shows the code, department, job position and status', () => {
    render(<OpenJobsPage />);
    const row = screen.getByText('Backend Engineer').closest('tr')!;
    expect(within(row).getByText('JOB-0001')).toBeInTheDocument();
    expect(within(row).getByText('Engineering')).toBeInTheDocument();
    expect(within(row).getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('Product Designer').closest('tr')!).toHaveTextContent('Draft');
  });

  it('follows the recruitment live topic', () => {
    render(<OpenJobsPage />);
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment'], true);
  });

  it('a viewer reads the list and has no Create, Edit, Publish or Delete', () => {
    state.grants = { 'recruitment.open_job.view': 'all' };
    render(<OpenJobsPage />);
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Create|Edit|Publish|Delete)/ })).not.toBeInTheDocument();
  });

  it('the quick filters Draft, Open and Closed ask the server, and a second click clears them', async () => {
    render(<OpenJobsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'open' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('Publish is offered only for an open job, and asks the server to publish it', async () => {
    render(<OpenJobsPage />);
    expect(screen.queryByRole('button', { name: 'Publish Product Designer' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publish Backend Engineer' }));
    expect(state.setPublished).toHaveBeenCalledWith({ id: 5, isPublished: true }, expect.anything());
  });

  it('Delete names the job, asks first, then deletes', async () => {
    render(<OpenJobsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Backend Engineer' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete "Backend Engineer"? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(5, expect.anything());
  });

  it('Create opens the form; clicking a row opens the details window', async () => {
    render(<OpenJobsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Job' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByText('Product Designer'));
    expect(screen.getByRole('dialog', { name: 'Product Designer' })).toBeInTheDocument();
  });
});
