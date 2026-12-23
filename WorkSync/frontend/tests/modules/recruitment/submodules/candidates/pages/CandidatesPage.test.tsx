import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CandidatesPage from '@/modules/recruitment/submodules/candidates/pages/CandidatesPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), remove: vi.fn(), move: vi.fn(), withdraw: vi.fn(), reject: vi.fn(), live: vi.fn(), usage: undefined as unknown }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({
  useCandidates: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useCandidate: () => ({ data: undefined }),
  useCandidateFilterOptions: () => ({ data: { recruitments: [{ id: 9, title: 'Backend Engineer - Round 1' }], sources: [{ id: 1, name: 'LinkedIn' }] } }),
  useCandidateMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false } }),
  useCandidateUsage: () => ({ data: state.usage, isPending: false }),
  useCandidateNotes: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useCandidateSkillZones: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useCandidateNoteMutations: () => ({ add: { mutateAsync: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
  useCandidateSkillZoneMutations: () => ({ add: { mutateAsync: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/modules/recruitment/submodules/pipeline/hooks/usePipeline', () => ({ usePipelineMutations: () => ({ moveCandidate: { mutate: state.move, isPending: false }, withdrawCandidate: { mutate: state.withdraw, isPending: false }, rejectCandidate: { mutate: state.reject, isPending: false } }),
  usePipelineRejectionReasons: () => ({ data: [{ id: 1, name: 'Not a fit', is_active: true, created_at: '' }] }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitments: () => ({ data: { data: [{ id: 9, title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer' }], total: 1, page: 1, per_page: 100 } }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: () => ({ data: [{ id: 1, name: 'LinkedIn', is_active: true, created_at: '' }] }),
  useRecruitmentListMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/recruitment/useInterviews', () => ({
  useInterviews: () => ({ data: { data: [], total: 0, page: 1, per_page: 50 }, isPending: false, isError: false, refetch: vi.fn() }),
  useInterviewMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false }, cancel: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const candidate = (patch: object = {}) => ({
  id: 1, recruitment_id: 9, recruitment_title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer', stage_id: 2, stage_name: 'Screening',
  name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, source_name: 'LinkedIn', resume_url: '/uploads/candidate-resumes/abc.pdf',
  cover_note: null, status: 'applied', rejection_reason_id: null, rejection_reason_name: null, hired_at: null, created_at: '2027-01-16T09:00:00Z',
  applied_via: 'manual', referral_name: null, created_by: 5, can: { edit: true, move_next: false, reject: false, withdraw: false }, next_stage: null, reject_stage_id: null, ...patch,
});
const MANAGER = { 'recruitment.candidate.view': 'all', 'recruitment.candidate.create': 'all', 'recruitment.candidate.edit': 'all', 'recruitment.candidate.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = [candidate(), candidate({ id: 2, name: 'Raj Shah', status: 'hired' })];
  state.usage = { record_label: 'Nina Patel', blocked: [], related: [{ key: 'notes', label: 'Notes', count: 0, items: [] }, { key: 'skill_zones', label: 'Skill Zones', count: 0, items: [] }] };
});

describe('Candidates list', () => {
  it('shows the recruitment, stage and status', () => {
    render(<CandidatesPage />);
    const row = screen.getByText('Nina Patel').closest('tr')!;
    expect(within(row).getByText('Backend Engineer - Round 1')).toBeInTheDocument();
    expect(within(row).getByText('Applied')).toBeInTheDocument();
    expect(screen.getByText('Raj Shah').closest('tr')!).toHaveTextContent('Hired');
  });

  it('follows the recruitment live topic', () => {
    render(<CandidatesPage />);
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment'], true);
  });

  it('a viewer with only the view key has no Add, Edit or Delete', () => {
    state.grants = { 'recruitment.candidate.view': 'all' };
    render(<CandidatesPage />);
    expect(screen.getByText('Nina Patel')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Add|Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('the status quick filters ask the server, and a second click clears them', async () => {
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Hired' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'hired' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hired' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('Delete names the candidate, shows what goes with it, and deletes once every acknowledgement is ticked', async () => {
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Nina Patel' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Nina Patel');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.remove).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('Add opens the form; clicking a row opens the tabbed profile window with Skill Zone and Notes tabs', async () => {
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Add Candidate/ }));
    expect(screen.getByRole('dialog', { name: 'Add Candidate' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByText('Raj Shah'));
    expect(screen.getByRole('dialog', { name: 'Raj Shah' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Skill Zone' }));
    expect(screen.getByText('Skill Zone (0)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(screen.getByText('Notes (0)')).toBeInTheDocument();
  });

  it('hides the Interviews tab from a viewer without that permission', async () => {
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Raj Shah'));
    expect(screen.queryByRole('tab', { name: 'Interviews' })).not.toBeInTheDocument();
  });

  it('shows an Interviews tab, with Schedule, when the viewer holds that permission', async () => {
    state.grants = { ...MANAGER, 'recruitment.interview.view': 'all', 'recruitment.interview.create': 'all' };
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Raj Shah'));
    await userEvent.click(screen.getByRole('tab', { name: 'Interviews' }));
    expect(screen.getByText('Interviews (0)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Schedule Interview' })).toBeInTheDocument();
  });
});

describe('Candidates from the careers page', () => {
  const CAREERS = { id: 5, name: 'Priya Rao', email: 'priya@example.com', applied_via: 'public', created_by: null, source_name: 'Company Careers Page', can: { edit: false, move_next: false, reject: false, withdraw: false }, reject_stage_id: null };

  it('lists them next to the ones HR added, with how each applied', () => {
    state.rows = [candidate(), candidate(CAREERS)];
    render(<CandidatesPage />);
    expect(screen.getByText('Priya Rao').closest('tr')!).toHaveTextContent('Career Site');
    expect(screen.getByText('Nina Patel').closest('tr')!).toHaveTextContent('Manual');
  });

  it('has Career Site and Manual chips that ask the server', async () => {
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Career Site/ }));
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ applied_via: 'public' })));
    await userEvent.click(screen.getByRole('button', { name: /Career Site/ }));
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ applied_via: undefined })));
  });

  it('offers Edit only on a candidate the viewer may edit (the server\'s can.edit), keeping the icons aligned', () => {
    state.rows = [candidate(), candidate(CAREERS)];
    render(<CandidatesPage />);
    expect(screen.getByRole('button', { name: 'Edit Nina Patel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Priya Rao' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Priya Rao' })).toBeInTheDocument();
  });

  it('the details window of a careers application is read-only: no Edit, a note says why, notes and skill zone stay open', async () => {
    state.rows = [candidate(CAREERS)];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Priya Rao'));
    const details = screen.getByRole('dialog', { name: /Priya Rao/ });
    expect(within(details).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(within(details).getByText(/Applied through the careers page: these details are the applicant's own/)).toBeInTheDocument();
    expect(within(details).getByRole('tab', { name: 'Notes' })).toBeInTheDocument();
    expect(within(details).getByRole('tab', { name: 'Skill Zone' })).toBeInTheDocument();
  });
});

describe('Candidates: move to next step', () => {
  const NEXT = { id: 3, name: 'Interview', stage_type: 'interview' };
  const MOVER = { ...MANAGER, 'recruitment.pipeline.edit': 'all' };
  beforeEach(() => { state.grants = { ...MOVER }; });

  it('offers the icon only where the server says the candidate can move on', () => {
    state.rows = [candidate({ can: { edit: true, move_next: true, reject: false, withdraw: false }, next_stage: NEXT }), candidate({ id: 2, name: 'Raj Shah', status: 'hired' })];
    render(<CandidatesPage />);
    expect(screen.getByRole('button', { name: 'Move Nina Patel to Interview' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Move Raj Shah/ })).not.toBeInTheDocument();
  });

  it('is not offered without the pipeline edit permission', () => {
    state.grants = { ...MANAGER };
    state.rows = [candidate({ can: { edit: true, move_next: true, reject: false, withdraw: false }, next_stage: NEXT })];
    render(<CandidatesPage />);
    expect(screen.queryByRole('button', { name: /Move Nina Patel/ })).not.toBeInTheDocument();
  });

  it('asks first, then moves from the stage it saw (so a stale list is refused by the server)', async () => {
    state.rows = [candidate({ can: { edit: true, move_next: true, reject: false, withdraw: false }, next_stage: NEXT })];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Move Nina Patel to Interview' }));
    expect(state.move).not.toHaveBeenCalled();
    expect(screen.getByText(/Move "Nina Patel" from Screening to Interview\?/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(state.move).toHaveBeenCalledWith({ candidateId: 1, body: { stage_id: 3, from_stage_id: 2 } }, expect.anything());
  });

  it('says Hire when the next step is the Hired stage', async () => {
    state.rows = [candidate({ can: { edit: true, move_next: true, reject: false, withdraw: false }, next_stage: { id: 4, name: 'Hired', stage_type: 'hired' } })];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Move Nina Patel to Hired' }));
    expect(screen.getByText('Are you sure you want to hire "Nina Patel"?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hire' })).toBeInTheDocument();
  });
});

describe('Candidates: filter drawer for a reporting manager', () => {
  it('offers Recruitment and Source from the candidate\'s own choices, without Recruitments or Configuration access', async () => {
    state.grants = { 'recruitment.candidate.view': 'own' };
    render(<CandidatesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Filter/ }));
    const drawer = await screen.findByRole('dialog', { name: /Filter Candidates/ });
    // One choice each, so the drawer shows them as fixed text (the "single option" rule) instead of an empty dropdown.
    expect(within(drawer).getByText('Backend Engineer - Round 1')).toBeInTheDocument();
    expect(within(drawer).getByText('LinkedIn')).toBeInTheDocument();
  });
});

describe('Candidates: close a candidacy (reject or withdraw)', () => {
  const OPEN = { 'recruitment.candidate.view': 'own', 'recruitment.pipeline.edit': 'own' };
  beforeEach(() => { state.grants = { ...OPEN }; });

  it('offers Reject and Withdraw in the details window only where the server says the viewer works this candidate', async () => {
    state.rows = [candidate({ can: { edit: false, move_next: false, reject: true, withdraw: true }, reject_stage_id: 5 }), candidate({ id: 2, name: 'Raj Shah', can: { edit: false, move_next: false, reject: false, withdraw: false } })];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Nina Patel'));
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByText('Raj Shah'));
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Withdraw' })).not.toBeInTheDocument();
  });

  it('Withdraw asks first, then marks the candidate withdrawn', async () => {
    state.rows = [candidate({ can: { edit: false, move_next: false, reject: true, withdraw: true }, reject_stage_id: 5 })];
    state.withdraw.mockImplementation((_id: number, handlers: { onSuccess: () => void }) => handlers.onSuccess());
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    expect(state.withdraw).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(state.withdraw).toHaveBeenCalledWith(1, expect.anything());
  });

  it('offers Reject on a candidate whose pipeline has no Cancelled stage too, rejecting them where they are', async () => {
    state.rows = [candidate({ can: { edit: false, move_next: false, reject: true, withdraw: true }, reject_stage_id: null })];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject Nina Patel?' });
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Rejection Reason/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Not a fit' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(state.reject).toHaveBeenCalledWith({ candidateId: 1, body: { from_stage_id: 2, rejection_reason_id: 1 } }, expect.anything());
    expect(state.move).not.toHaveBeenCalled();
  });

  it('Reject opens the reject window with the reasons (the same one as the pipeline board)', async () => {
    state.rows = [candidate({ can: { edit: false, move_next: false, reject: true, withdraw: true }, reject_stage_id: 5 })];
    render(<CandidatesPage />);
    await userEvent.click(screen.getByText('Nina Patel'));
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Reject Nina Patel?')).toBeInTheDocument();
  });
});
