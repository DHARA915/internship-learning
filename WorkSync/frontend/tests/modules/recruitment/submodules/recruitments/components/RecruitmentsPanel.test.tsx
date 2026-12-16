import type { ReactElement } from 'react';
import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { RecruitmentsPanel } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentsPanel';
import type { Recruitment, RecruitmentParams } from '@/modules/recruitment/submodules/recruitments/types/recruitment.types';

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const OPEN: Recruitment = {
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, open_job_vacancies: 2, open_job_status: 'open', title: 'Round 1', description: null,
  start_date: null, open_job_closing_date: null, status: 'open', closed_at: null, manager_ids: [], stage_count: 2, created_at: '',
};
const CLOSED: Recruitment = { ...OPEN, id: 2, title: 'Round 0', status: 'closed', closed_at: '2027-01-01' };

const state = vi.hoisted(() => ({ rows: [] as Recruitment[] }));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitments: (params: RecruitmentParams) => {
    const matching = state.rows.filter((row) => !params.status || row.status === params.status);
    return { data: { data: matching, total: matching.length, page: 1, per_page: params.per_page }, isPending: false, isError: false, refetch: vi.fn() };
  },
  useRecruitmentMutations: () => ({ remove: { mutate: vi.fn(), isPending: false } }),
}));

const CAN = { create: true, edit: true, delete: true };

describe('RecruitmentsPanel', () => {
  it('offers to open a recruitment when the job is open and has none yet', () => {
    state.rows = [];
    render(<RecruitmentsPanel openJobId={9} jobOpen jobTitle="Backend Engineer" jobVacancies={2} jobClosingDate={null} can={CAN} />);
    expect(screen.getByRole('button', { name: /Open Recruitment/ })).toBeInTheDocument();
  });

  it('hides Open Recruitment once the job has a recruitment, even a closed one', () => {
    state.rows = [CLOSED];
    render(<RecruitmentsPanel openJobId={9} jobOpen jobTitle="Backend Engineer" jobVacancies={2} jobClosingDate={null} can={CAN} />);
    expect(screen.queryByRole('button', { name: /Open Recruitment/ })).not.toBeInTheDocument();
    expect(screen.getByText(/already has a recruitment/)).toBeInTheDocument();
  });

  it('hides Open Recruitment while one is open', () => {
    state.rows = [OPEN];
    render(<RecruitmentsPanel openJobId={9} jobOpen jobTitle="Backend Engineer" jobVacancies={2} jobClosingDate={null} can={CAN} />);
    expect(screen.queryByRole('button', { name: /Open Recruitment/ })).not.toBeInTheDocument();
  });

  it('hides Open Recruitment while the job itself is not open', () => {
    state.rows = [];
    render(<RecruitmentsPanel openJobId={9} jobOpen={false} jobTitle="Backend Engineer" jobVacancies={2} jobClosingDate={null} can={CAN} />);
    expect(screen.queryByRole('button', { name: /Open Recruitment/ })).not.toBeInTheDocument();
  });

  it('has no Open / Closed filter: a job has only one recruitment, so there is nothing to filter', () => {
    state.rows = [OPEN];
    render(<RecruitmentsPanel openJobId={9} jobOpen jobTitle="Backend Engineer" jobVacancies={2} jobClosingDate={null} can={CAN} />);
    expect(screen.getByText('Round 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Closed' })).not.toBeInTheDocument();
  });
});
