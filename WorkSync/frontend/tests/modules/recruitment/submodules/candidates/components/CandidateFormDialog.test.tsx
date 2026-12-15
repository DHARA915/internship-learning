import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { CandidateFormDialog } from '@/modules/recruitment/submodules/candidates/components/CandidateFormDialog';
import type { Candidate } from '@/modules/recruitment';

const state = vi.hoisted(() => ({
  create: vi.fn(), update: vi.fn(),
  recruitments: [{ id: 9, title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer', open_job_is_published: true }] as Array<{ id: number; title: string; open_job_title: string; open_job_is_published: boolean }>,
}));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({
  useCandidateMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
  useCandidateNotes: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useCandidateSkillZones: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useCandidateNoteMutations: () => ({ add: { mutateAsync: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
  useCandidateSkillZoneMutations: () => ({ add: { mutateAsync: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitments: () => ({ data: { data: state.recruitments, total: state.recruitments.length, page: 1, per_page: 100 } }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: (list: { name: string }) => (list.name === 'rejection-reasons'
    ? { data: [{ id: 2, name: 'Not a fit', is_active: true, created_at: '' }] }
    : { data: [{ id: 1, name: 'LinkedIn', is_active: true, created_at: '' }] }),
  useRecruitmentListMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => {} }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { managers: [{ id: 3, name: 'Daniel Nguyen' }] } }) }));

const onClose = vi.fn();
const REQUIRED_FIELDS = { gender: 'Female' as const, dob: '1995-05-20', address: '12 Baker Street', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560001' };
const NEW_FIELDS = { ...REQUIRED_FIELDS, portfolio_url: null, referred_by: null };
const CANDIDATE: Candidate = {
  id: 1, recruitment_id: 9, recruitment_title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer', stage_id: 2, stage_name: 'Applied',
  name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, source_name: 'LinkedIn',
  resume_url: '/uploads/candidate-resumes/abc.pdf', cover_note: 'Keen to join', status: 'applied', rejection_reason_id: null, rejection_reason_name: null,
  hired_at: null, created_at: '2027-01-16T09:00:00Z', referred_by_name: null, ...NEW_FIELDS,
};
const fillRequiredDetails = async () => {
  await pick(/Gender/, 'Female');
  await userEvent.type(screen.getByLabelText(/Date of Birth/), REQUIRED_FIELDS.dob);
  await userEvent.type(screen.getByLabelText(/^Address/), REQUIRED_FIELDS.address);
  await userEvent.type(screen.getByLabelText(/^City/), REQUIRED_FIELDS.city);
  await userEvent.type(screen.getByLabelText(/^State/), REQUIRED_FIELDS.state);
  await userEvent.type(screen.getByLabelText(/^Country/), REQUIRED_FIELDS.country);
  await userEvent.type(screen.getByLabelText(/Zip Code/), REQUIRED_FIELDS.zip);
};
const pdf = new File(['%PDF'], 'resume.pdf', { type: 'application/pdf' });
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => {
  vi.clearAllMocks();
  state.recruitments = [{ id: 9, title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer', open_job_is_published: true }];
});

describe('Add Candidate', () => {
  it('shows what is missing and sends nothing', async () => {
    render(<CandidateFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText("Enter the candidate's name")).toBeInTheDocument();
    expect(screen.getByText('Attach the resume')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('has no Notes or Skill Zone yet — the candidate has not been saved', () => {
    render(<CandidateFormDialog target={{ mode: 'create' }} onClose={onClose} canEdit />);
    expect(screen.queryByText(/^Notes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Skill Zone/)).not.toBeInTheDocument();
  });

  it('sends the exact payload with the resume attached', async () => {
    render(<CandidateFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await pick(/Recruitment/, 'Backend Engineer - Round 1 (Backend Engineer)');
    await userEvent.type(screen.getByLabelText(/Name/), ' Nina Patel ');
    await userEvent.type(screen.getByLabelText(/Email/), 'nina@example.com');
    await userEvent.type(screen.getByLabelText(/Phone/), '9876543210');
    await fillRequiredDetails();
    await pick(/Source/, 'LinkedIn');
    await userEvent.upload(screen.getByLabelText('Attachments'), pdf);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      body: { recruitment_id: 9, name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: null, ...NEW_FIELDS },
      file: pdf,
    });
  });

  it('does not offer a recruitment whose job is not published', async () => {
    state.recruitments = [
      { id: 9, title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer', open_job_is_published: true },
      { id: 11, title: 'Designer - Round 1', open_job_title: 'Product Designer', open_job_is_published: false },
    ];
    render(<CandidateFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Recruitment/ }));
    expect(await screen.findByRole('option', { name: 'Backend Engineer - Round 1 (Backend Engineer)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Designer - Round 1/ })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation(() => { throw new ApiError('Please correct the highlighted fields', 422, { email: 'A candidate with this email has already applied for this recruitment.' }); });
    render(<CandidateFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await pick(/Recruitment/, 'Backend Engineer - Round 1 (Backend Engineer)');
    await userEvent.type(screen.getByLabelText(/Name/), 'Nina Patel');
    await userEvent.type(screen.getByLabelText(/Email/), 'nina@example.com');
    await userEvent.type(screen.getByLabelText(/Phone/), '9876543210');
    await fillRequiredDetails();
    await pick(/Source/, 'LinkedIn');
    await userEvent.upload(screen.getByLabelText('Attachments'), pdf);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already applied for this recruitment/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit Candidate', () => {
  it('opens filled in, with the recruitment fixed, and sends the edit payload', async () => {
    render(<CandidateFormDialog target={{ mode: 'edit', row: CANDIDATE }} onClose={onClose} />);
    expect(screen.getByLabelText(/Name/)).toHaveValue('Nina Patel');
    expect(screen.getByText(/Backend Engineer - Round 1 — Applied/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Recruitment/)).not.toBeInTheDocument();
    expect(screen.getByText('Notes (0)')).toBeInTheDocument();
    expect(screen.getByText('Skill Zone (0)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Note' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: 'Keen to join', status: 'applied', rejection_reason_id: null, ...NEW_FIELDS },
      file: null,
    });
  });

  it('offers to add a Note and a Skill Zone entry when the viewer can edit', () => {
    render(<CandidateFormDialog target={{ mode: 'edit', row: CANDIDATE }} onClose={onClose} canEdit />);
    expect(screen.getByRole('button', { name: 'Add Note' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add To Skill Zone' })).toBeInTheDocument();
  });

  it('a rejected status requires a reason before saving', async () => {
    render(<CandidateFormDialog target={{ mode: 'edit', row: CANDIDATE }} onClose={onClose} />);
    await pick(/Status/, 'Rejected');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose why the candidate was rejected')).toBeInTheDocument();
    expect(state.update).not.toHaveBeenCalled();

    await pick(/Rejection Reason/, 'Not a fit');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: 'Keen to join', status: 'rejected', rejection_reason_id: 2, ...NEW_FIELDS },
      file: null,
    });
  });

  it('clears a leftover rejection reason when moving a rejected candidate to another status', async () => {
    const rejected: Candidate = { ...CANDIDATE, status: 'rejected', rejection_reason_id: 2, rejection_reason_name: 'Not a fit' };
    render(<CandidateFormDialog target={{ mode: 'edit', row: rejected }} onClose={onClose} />);
    expect(screen.getByRole('combobox', { name: /Rejection Reason/ })).toBeInTheDocument();

    await pick(/Status/, 'Hired');
    expect(screen.queryByRole('combobox', { name: /Rejection Reason/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: 'Keen to join', status: 'hired', rejection_reason_id: null, ...NEW_FIELDS },
      file: null,
    });
  });
});
