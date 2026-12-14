import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PipelineBoard } from '@/modules/recruitment/submodules/pipeline/components/PipelineBoard';

const state = vi.hoisted(() => ({
  board: undefined as unknown, isPending: false, isError: false, refetch: vi.fn(), moveCandidate: { mutate: vi.fn(), isPending: false },
}));
vi.mock('@/modules/recruitment/submodules/pipeline/hooks/usePipeline', () => ({
  usePipelineBoard: () => ({ data: state.board, isPending: state.isPending, isError: state.isError, error: new Error('Could not load the board.'), refetch: state.refetch }),
  usePipelineMutations: () => ({ moveCandidate: state.moveCandidate }),
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const stage = (patch: object = {}) => ({ id: 1, recruitment_id: 9, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [], ...patch });
const candidate = (patch: object = {}) => ({
  id: 1, recruitment_id: 9, recruitment_title: 'Backend Engineer', open_job_title: 'Backend Engineer', stage_id: 1, stage_name: 'Applied',
  name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, source_name: 'LinkedIn', resume_url: '/uploads/candidate-resumes/abc.pdf',
  cover_note: 'Excited about this role.', status: 'applied', rejection_reason_id: null, rejection_reason_name: null, hired_at: null, created_at: '2027-01-16T09:00:00Z', ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  state.isPending = false;
  state.isError = false;
  state.board = {
    recruitment: { id: 9, title: 'Backend Engineer' },
    stages: [stage(), stage({ id: 2, name: 'Screening', stage_type: 'test', sequence: 2 }), stage({ id: 3, name: 'Hired', stage_type: 'hired', sequence: 3 })],
    candidates: [candidate(), candidate({ id: 2, name: 'Raj Shah', stage_id: 2, stage_name: 'Screening', status: 'in_progress' })],
  };
});

describe('PipelineBoard', () => {
  it('shows a loader while the board is loading', () => {
    state.isPending = true;
    state.board = undefined;
    render(<PipelineBoard recruitmentId={9} canEdit canApprove />);
    expect(screen.queryByText('Applied')).not.toBeInTheDocument();
  });

  it('shows the server error and retries', async () => {
    state.isError = true;
    state.board = undefined;
    render(<PipelineBoard recruitmentId={9} canEdit canApprove />);
    expect(screen.getByText('Could not load the board.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it('renders each stage as a column with its own candidates and count', () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove />);
    expect(screen.getByText('Applied', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Nina Patel')).toBeInTheDocument();
    expect(screen.getByText('Raj Shah')).toBeInTheDocument();
    expect(screen.getByText('No candidates')).toBeInTheDocument();
  });

  it('an empty recruitment with no stages shows an empty state', () => {
    state.board = { recruitment: { id: 9, title: 'Backend Engineer' }, stages: [], candidates: [] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove />);
    expect(screen.getByText('No stages to show. Add stages to this recruitment first.')).toBeInTheDocument();
  });

  it('clicking a card opens its details, résumé link and cover note, view-only', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove />);
    await userEvent.click(screen.getByText('Nina Patel'));
    const dialog = screen.getByRole('dialog', { name: 'Nina Patel' });
    expect(dialog).toHaveTextContent('nina@example.com');
    expect(dialog).toHaveTextContent('Excited about this role.');
    expect(screen.getByRole('link', { name: 'View résumé' })).toHaveAttribute('href', '/uploads/candidate-resumes/abc.pdf');
  });
});
