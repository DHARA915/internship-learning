import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PipelinePage from '@/modules/recruitment/submodules/pipeline/pages/PipelinePage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, recruitments: [] as unknown[], boardRecruitmentId: null as number | null, live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null }) }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/modules/recruitment/submodules/pipeline/hooks/usePipeline', () => ({
  usePipelineRecruitments: () => ({ data: state.recruitments, isPending: false }),
  usePipelineBoard: (recruitmentId: number) => { state.boardRecruitmentId = recruitmentId; return { data: undefined, isPending: true, isError: false }; },
  usePipelineMutations: () => ({ moveCandidate: { mutate: vi.fn(), isPending: false } }),
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const MANAGER = { 'recruitment.recruitment_pipeline.view': 'own', 'recruitment.recruitment_pipeline.edit': 'own', 'recruitment.recruitment_pipeline.approve': 'own' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.recruitments = [{ id: 9, title: 'Backend Engineer', open_job_title: 'Backend Engineer' }, { id: 10, title: 'QA Engineer', open_job_title: 'QA Engineer' }];
  state.boardRecruitmentId = null;
});

describe('PipelinePage', () => {
  it('follows the recruitment live topic', () => {
    render(<PipelinePage />);
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment']);
  });

  it('auto-selects the first recruitment and shows it in the picker', () => {
    render(<PipelinePage />);
    expect(screen.getByRole('combobox', { name: /Recruitment/ })).toHaveAttribute('placeholder', 'Backend Engineer (Backend Engineer)');
    expect(state.boardRecruitmentId).toBe(9);
  });

  it('switching the picker loads that recruitment\'s board', async () => {
    render(<PipelinePage />);
    await userEvent.click(screen.getByRole('combobox', { name: /Recruitment/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'QA Engineer (QA Engineer)' }));
    expect(state.boardRecruitmentId).toBe(10);
  });

  it('shows an empty state when no recruitment has a board for the viewer', () => {
    state.recruitments = [];
    render(<PipelinePage />);
    expect(screen.getByText('No open recruitment has a pipeline for you to work right now.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Recruitment/ })).not.toBeInTheDocument();
  });
});
