import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecruitmentsPage from '@/modules/recruitment/submodules/recruitments/pages/RecruitmentsPage';
import type { Recruitment } from '@/modules/recruitment/submodules/recruitments/types/recruitment.types';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, rows: [] as Recruitment[], list: vi.fn(), remove: vi.fn(), live: vi.fn(), stages: [] as unknown[], usage: undefined as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitments: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useRecruitmentFormOptions: () => ({ data: { jobs: [{ id: 9, title: 'Backend Engineer', vacancies: 2, closing_date: null, is_published: true }], stage_templates: [{ name: 'Applied', stage_type: 'initial' }] }, isPending: false }),
  useStageManagerCandidates: () => ({ data: [] }),
  useRecruitmentStages: () => ({ data: state.stages, isPending: false, isError: false, refetch: vi.fn() }),
  useRecruitmentMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false },
    removeStage: { mutate: vi.fn(), isPending: false }, createStage: { mutate: vi.fn(), isPending: false }, updateStage: { mutate: vi.fn(), isPending: false },
  }),
  useStageUsage: () => ({ data: undefined, isPending: false }),
  useRecruitmentUsage: () => ({ data: state.usage, isPending: false }),
}));
vi.mock('@/hooks/queries/recruitment/useOpenJobs', () => ({
  useOpenJobs: () => ({ data: { data: [{ id: 9, title: 'Backend Engineer' }], total: 1, page: 1, per_page: 100 } }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const recruitment = (patch: object = {}): Recruitment => ({
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, open_job_vacancies: 2, open_job_status: 'open', title: 'Round 1', description: null,
  start_date: null, open_job_closing_date: null, status: 'open', closed_at: null, manager_ids: [], stage_count: 2, created_at: '2027-01-16T09:00:00Z', ...patch,
});
const MANAGER = { 'recruitment.recruitment.view': 'all', 'recruitment.recruitment.edit': 'all', 'recruitment.recruitment.delete': 'all', 'recruitment.open_job.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = [recruitment(), recruitment({ id: 2, title: 'Round 2', open_job_title: 'Product Designer', status: 'closed' })];
  state.stages = [];
  state.usage = { record_label: 'Round 1', blocked: [{ key: 'candidates', label: 'Candidates', count: 0, items: [] }], related: [{ key: 'managers', label: 'Recruitment Managers', count: 0 }, { key: 'stages', label: 'Pipeline Stages', count: 2 }] };
});

describe('Recruitments list', () => {
  it('shows every recruitment with the job it belongs to, not just one job\'s', () => {
    render(<RecruitmentsPage />);
    const row = screen.getByText('Round 1').closest('tr')!;
    expect(within(row).getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.getByText('Round 2').closest('tr')!).toHaveTextContent('Product Designer');
  });

  it('follows the recruitment live topic', () => {
    render(<RecruitmentsPage />);
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment'], true);
  });

  it('has Open Recruitment only with the create permission', () => {
    const { unmount } = render(<RecruitmentsPage />);
    expect(screen.queryByRole('button', { name: /Open Recruitment/ })).not.toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'recruitment.recruitment.create': 'all' };
    render(<RecruitmentsPage />);
    expect(screen.getByRole('button', { name: /Open Recruitment/ })).toBeInTheDocument();
  });

  it('Open Recruitment opens the same form as a job\'s own panel, asking which open job', async () => {
    state.grants = { ...MANAGER, 'recruitment.recruitment.create': 'all' };
    render(<RecruitmentsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Open Recruitment/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Open Recruitment' });
    expect(within(dialog).getByRole('combobox', { name: /Open Job/ })).toBeInTheDocument();
    expect(within(dialog).getByText(/Pipeline Stages/)).toBeInTheDocument();
  });

  it('a viewer with only the view key has no Edit or Delete', () => {
    state.grants = { 'recruitment.recruitment.view': 'all' };
    render(<RecruitmentsPage />);
    expect(screen.getByText('Round 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('asks only for recruitments whose job is published (an unpublished job\'s recruitment is hidden)', () => {
    render(<RecruitmentsPage />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ published: 'yes' }));
  });

  it('the status quick filters ask the server, and a second click clears them', async () => {
    render(<RecruitmentsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Closed' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'closed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Closed' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('Delete names the recruitment, shows what goes with it, and deletes once every acknowledgement is ticked', async () => {
    render(<RecruitmentsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Round 1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Round 1');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.remove).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('blocks deleting a recruitment that still has candidates in it', async () => {
    state.usage = { record_label: 'Round 1', blocked: [{ key: 'candidates', label: 'Candidates', count: 4, items: [] }], related: [], blocked_hint: 'Close the recruitment instead of deleting it while it still has candidates.' };
    render(<RecruitmentsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Round 1' }));
    expect(await screen.findByText('Close the recruitment instead of deleting it while it still has candidates.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(state.remove).not.toHaveBeenCalled();
  });

  it('clicking a row opens the details window with its pipeline stages', async () => {
    render(<RecruitmentsPage />);
    await userEvent.click(screen.getByText('Round 1'));
    expect(screen.getByRole('dialog', { name: 'Round 1' })).toBeInTheDocument();
    expect(screen.getByText('Pipeline Stages (0)')).toBeInTheDocument();
  });
});
