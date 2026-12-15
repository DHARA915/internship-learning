import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecruitmentDashboardPage from '@/modules/recruitment/submodules/dashboard/pages/RecruitmentDashboardPage';
import type { RecruitmentDashboard } from '@/modules/recruitment/submodules/dashboard/types/dashboard.types';

const state = vi.hoisted(() => ({ live: vi.fn(), data: null as RecruitmentDashboard | null, isPending: false, isError: false }));
vi.mock('@/hooks/queries/recruitment/useRecruitmentDashboard', () => ({
  useRecruitmentDashboard: () => ({ data: state.data, isPending: state.isPending, isError: state.isError, error: null, refetch: vi.fn() }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/components/common/dashboard', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  SeriesChart: () => <div>series</div>, DonutChart: () => <div>donut</div>,
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const DATA: RecruitmentDashboard = {
  today: '2026-12-15',
  open_jobs: { open: 3, draft: 1, closed: 2, published: 2 },
  applications: { total: 50, this_month: 6 },
  hires: { total: 4, this_month: 1 },
  funnel: [{ stage_type: 'initial', count: 10 }, { stage_type: 'hired', count: 4 }],
  interviews_upcoming: 3,
  year: { year: 2026, applications_by_month: [{ month: 12, count: 6 }] },
  upcoming_interviews: [{ id: 1, candidate_name: 'Jane Doe', recruitment_title: 'Backend Engineer', scheduled_at: '2027-01-10T10:00:00Z', mode: 'video' }],
  recent_hires: [{ id: 9, name: 'Sam Lee', recruitment_title: 'QA Engineer', hired_at: '2027-01-02' }],
};

beforeEach(() => { vi.clearAllMocks(); state.data = { ...DATA }; state.isPending = false; state.isError = false; });

describe('Recruitment → Dashboard', () => {
  it('shows the stat cards and follows the recruitment live topic', () => {
    render(<RecruitmentDashboardPage />);
    expect(screen.getByText('Open Jobs')).toBeInTheDocument();
    expect(screen.getByText('50', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Applications')).toBeInTheDocument();
    expect(screen.getByText('Hires')).toBeInTheDocument();
    expect(screen.getByText('Interviews Scheduled')).toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment']);
  });

  it('lists the upcoming interviews and recent hires', () => {
    render(<RecruitmentDashboardPage />);
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('Sam Lee')).toBeInTheDocument();
  });

  it('shows a loader while pending', () => {
    state.isPending = true;
    state.data = null;
    render(<RecruitmentDashboardPage />);
    expect(screen.queryByText('Open Jobs')).not.toBeInTheDocument();
  });
});
