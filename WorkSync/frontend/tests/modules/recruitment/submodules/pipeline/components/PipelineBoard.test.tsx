import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PipelineBoard } from '@/modules/recruitment/submodules/pipeline/components/PipelineBoard';

const state = vi.hoisted(() => ({
  board: undefined as unknown, isPending: false, isError: false, refetch: vi.fn(), moveCandidate: { mutate: vi.fn(), isPending: false }, withdrawCandidate: { mutate: vi.fn(), isPending: false }, rejectCandidate: { mutate: vi.fn(), isPending: false },
  removeStage: vi.fn(), createStage: vi.fn(), updateStage: vi.fn(), stageUsage: undefined as unknown,
}));
vi.mock('@/modules/recruitment/submodules/pipeline/hooks/usePipeline', () => ({
  usePipelineBoard: () => ({ data: state.board, isPending: state.isPending, isError: state.isError, error: new Error('Could not load the board.'), refetch: state.refetch }),
  usePipelineMutations: () => ({ moveCandidate: state.moveCandidate, withdrawCandidate: state.withdrawCandidate, rejectCandidate: state.rejectCandidate }),
  usePipelineRejectionReasons: () => ({ data: [{ id: 1, name: 'Not a fit', is_active: true, created_at: '' }] }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentMutations: () => ({
    removeStage: { mutate: state.removeStage, isPending: false }, createStage: { mutate: state.createStage, isPending: false }, updateStage: { mutate: state.updateStage, isPending: false },
  }),
  useStageUsage: () => ({ data: state.stageUsage, isPending: false }),
  useStageManagerCandidates: () => ({ data: [] }),
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const stage = (patch: object = {}) => ({ id: 1, recruitment_id: 9, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [], ...patch });
const candidate = (patch: object = {}) => ({
  id: 1, recruitment_id: 9, recruitment_title: 'Backend Engineer', open_job_title: 'Backend Engineer', stage_id: 1, stage_name: 'Applied',
  name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, source_name: 'LinkedIn', resume_url: '/uploads/candidate-resumes/abc.pdf',
  cover_note: 'Excited about this role.', status: 'applied', rejection_reason_id: null, rejection_reason_name: null, hired_at: null, created_at: '2027-01-16T09:00:00Z',
  can: { edit: false, move_next: false, reject: false, withdraw: false }, next_stage: null, reject_stage_id: null, ...patch,
});

const ALL_STAGES = [stage(), stage({ id: 2, name: 'Screening', stage_type: 'test', sequence: 2 }), stage({ id: 3, name: 'Hired', stage_type: 'hired', sequence: 3 })];

beforeEach(() => {
  vi.clearAllMocks();
  state.isPending = false;
  state.isError = false;
  state.stageUsage = { record_label: 'Applied (Backend Engineer)', blocked: [{ key: 'candidates', label: 'Candidates', count: 0, items: [] }], related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }], blocked_hint: 'Move these candidates to another stage before deleting it.' };
  state.board = {
    recruitment: { id: 9, title: 'Backend Engineer' },
    stages: ALL_STAGES,
    all_stages: ALL_STAGES,
    candidates: [candidate(), candidate({ id: 2, name: 'Raj Shah', stage_id: 2, stage_name: 'Screening', status: 'in_progress' })],
  };
});

describe('PipelineBoard', () => {
  it('shows a loader while the board is loading', () => {
    state.isPending = true;
    state.board = undefined;
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.queryByText('Applied')).not.toBeInTheDocument();
  });

  it('shows the server error and retries', async () => {
    state.isError = true;
    state.board = undefined;
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.getByText('Could not load the board.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it('renders each stage as a column with its own candidates and count', () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.getByText('Applied', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Nina Patel')).toBeInTheDocument();
    expect(screen.getByText('Raj Shah')).toBeInTheDocument();
    expect(screen.getByText('No candidates')).toBeInTheDocument();
  });

  it('an empty recruitment with no stages shows an empty state', () => {
    state.board = { recruitment: { id: 9, title: 'Backend Engineer' }, stages: [], all_stages: [], candidates: [] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.getByText('No stages to show. Add stages to this recruitment first.')).toBeInTheDocument();
  });

  it('clicking a card opens its details, resume link and cover note, view-only', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    const dialog = screen.getByRole('dialog', { name: 'Nina Patel' });
    expect(dialog).toHaveTextContent('nina@example.com');
    expect(dialog).toHaveTextContent('Excited about this role.');
    expect(screen.getByRole('link', { name: 'View resume' })).toHaveAttribute('href', '/uploads/candidate-resumes/abc.pdf');
  });

  it('each stage has its own search, filtering only that stage\'s cards by name', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search Applied…' }), 'Raj');
    expect(screen.queryByText('Nina Patel')).not.toBeInTheDocument();
    expect(screen.getByText('No matching candidates')).toBeInTheDocument();
    // The other stage's search and cards are unaffected.
    expect(screen.getByText('Raj Shah')).toBeInTheDocument();
  });

  it('opening a candidate\'s details offers moving them to the next stage, which does the same move as dragging', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(await screen.findByRole('button', { name: 'Move to Screening' }));
    expect(state.moveCandidate.mutate).toHaveBeenCalledWith({ candidateId: 1, body: { stage_id: 2, from_stage_id: 1 } }, expect.anything());
  });

  it('the last stage\'s candidates have no "move to next stage" action', async () => {
    state.board = {
      ...(state.board as { stages: unknown }),
      candidates: [candidate(), candidate({ id: 3, name: 'Elena Ruiz', stage_id: 3, stage_name: 'Hired', status: 'hired' })],
    };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Elena Ruiz'));
    expect(await screen.findByRole('dialog', { name: 'Elena Ruiz' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Move to/ })).not.toBeInTheDocument();
  });

  it('moving to next stage is disabled without edit permission', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit={false} canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    expect(await screen.findByRole('button', { name: 'Move to Screening' })).toBeDisabled();
  });
});

describe('PipelineBoard: dragging', () => {
  const dragHandles = () => document.querySelectorAll('[aria-roledescription="draggable"]').length;

  it('cards can be dragged by default (HR)', () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(dragHandles()).toBeGreaterThan(0);
  });

  it('a reporting / stage manager cannot drag at all: they use "Move to ..." one stage at a time', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} canDrag={false} />);
    expect(dragHandles()).toBe(0);
    await userEvent.click(screen.getByText('Nina Patel'));
    expect(await screen.findByRole('button', { name: 'Move to Screening' })).toBeEnabled();
  });
});

describe('PipelineBoard: managing a stage from its column menu', () => {
  it('shows no stage actions menu without canManageStages', () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.queryByRole('button', { name: 'Actions for Applied stage' })).not.toBeInTheDocument();
  });

  it('edits a stage from its column menu', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Applied stage' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit Stage' }));
    expect(await screen.findByRole('dialog', { name: 'Update Stage' })).toBeInTheDocument();
  });

  it('deletes a stage from its column menu once every acknowledgement is ticked', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Applied stage' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete Stage' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Applied (Backend Engineer)');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.removeStage).toHaveBeenCalledWith(1, expect.anything());
  });

  it('blocks deleting a stage that still has candidates in it', async () => {
    state.stageUsage = {
      record_label: 'Applied (Backend Engineer)',
      blocked: [{ key: 'candidates', label: 'Candidates', count: 2, items: [{ label: 'Nina Patel', sublabel: 'nina@example.com' }] }],
      related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }],
      blocked_hint: 'Move these candidates to another stage before deleting it.',
    };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Applied stage' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete Stage' }));
    expect(await screen.findByText('Move these candidates to another stage before deleting it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(state.removeStage).not.toHaveBeenCalled();
  });
});

describe('PipelineBoard: a stage manager (own scope) hands candidates on and rejects', () => {
  const WITH_CANCELLED = [...ALL_STAGES, stage({ id: 4, name: 'Rejected', stage_type: 'cancelled', sequence: 4 })];

  it('the details window offers Move to the next stage even when someone else manages it, taken from the whole pipeline', async () => {
    state.board = { ...(state.board as object), stages: [ALL_STAGES[0]], all_stages: ALL_STAGES, candidates: [candidate()] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    expect(screen.queryByText('Screening')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Nina Patel'));
    expect(await screen.findByRole('button', { name: 'Move to Screening' })).toBeEnabled();
  });

  const MAY_REJECT = { can: { edit: false, move_next: false, reject: true, withdraw: true } };
  const chooseReason = async (dialog: HTMLElement) => {
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Rejection Reason/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Not a fit' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
  };

  it('with a Cancelled stage, Reject asks for a reason and moves them into that stage', async () => {
    state.board = { ...(state.board as object), stages: [ALL_STAGES[0]], all_stages: WITH_CANCELLED, candidates: [candidate({ ...MAY_REJECT, reject_stage_id: 4 })] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject Nina Patel?' });
    expect(dialog).toHaveTextContent('moves them to the Cancelled stage');
    await chooseReason(dialog);
    expect(state.moveCandidate.mutate).toHaveBeenCalledWith({ candidateId: 1, body: { stage_id: 4, from_stage_id: 1, rejection_reason_id: 1 } }, expect.anything());
    expect(state.rejectCandidate.mutate).not.toHaveBeenCalled();
  });

  it('with no Cancelled stage, every stage still offers Reject from the card menu, and it rejects them where they are', async () => {
    state.board = { ...(state.board as object), candidates: [candidate(MAY_REJECT), candidate({ ...MAY_REJECT, id: 2, name: 'Raj Shah', stage_id: 2, stage_name: 'Screening', status: 'in_progress' })] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Nina Patel' }));
    expect(await screen.findByRole('menuitem', { name: 'Reject' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Raj Shah' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject Raj Shah?' });
    expect(dialog).toHaveTextContent('takes them off the Pipeline board');
    await chooseReason(dialog);
    expect(state.rejectCandidate.mutate).toHaveBeenCalledWith({ candidateId: 2, body: { from_stage_id: 2, rejection_reason_id: 1 } }, expect.anything());
    expect(state.moveCandidate.mutate).not.toHaveBeenCalled();
  });

  it('nothing is sent until a reason is chosen', async () => {
    state.board = { ...(state.board as object), candidates: [candidate(MAY_REJECT)] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Reject Nina Patel?' })).getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Choose why this candidate is being rejected')).toBeInTheDocument();
    expect(state.rejectCandidate.mutate).not.toHaveBeenCalled();
  });

  it('has no Reject, in the details window or the card menu, when the server says the viewer may not decide', async () => {
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Nina Patel' }));
    expect(await screen.findByRole('menuitem', { name: 'View details' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Reject' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'View details' }));
    expect(await screen.findByRole('dialog', { name: 'Nina Patel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('"Move to" skips a Cancelled stage that sits right after the current one', async () => {
    const CANCELLED_FIRST = [stage(), stage({ id: 4, name: 'Rejected', stage_type: 'cancelled', sequence: 2 }), stage({ id: 2, name: 'Screening', stage_type: 'test', sequence: 3 })];
    state.board = { ...(state.board as object), stages: [CANCELLED_FIRST[0]], all_stages: CANCELLED_FIRST, candidates: [candidate()] };
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Nina Patel'));
    expect(screen.getByRole('button', { name: 'Move to Screening' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move to Rejected' })).not.toBeInTheDocument();
  });
});

describe('PipelineBoard: withdraw', () => {
  const STAGES = [stage(), stage({ id: 2, name: 'Screening', stage_type: 'test', sequence: 2 })];

  it('offers Withdraw only on a candidate the server says the viewer may close, and asks before marking them withdrawn', async () => {
    state.board = { recruitment: { id: 9, title: 'Backend Engineer' }, stages: STAGES, all_stages: STAGES, candidates: [candidate({ can: { edit: false, move_next: false, reject: false, withdraw: true } }), candidate({ id: 2, name: 'Raj Shah' })] };
    state.withdrawCandidate.mutate.mockImplementation((_id: number, handlers: { onSuccess: () => void }) => handlers.onSuccess());
    render(<PipelineBoard recruitmentId={9} canEdit canApprove canManageStages={false} />);
    await userEvent.click(screen.getByText('Raj Shah'));
    expect(screen.queryByRole('button', { name: 'Withdraw' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(state.withdrawCandidate.mutate).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(state.withdrawCandidate.mutate).toHaveBeenCalledWith(1, expect.anything());
  });
});
