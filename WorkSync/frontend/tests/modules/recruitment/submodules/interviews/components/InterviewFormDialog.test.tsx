import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { InterviewFormDialog } from '@/modules/recruitment/submodules/interviews/components/InterviewFormDialog';
import type { Interview } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useInterviews', () => ({
  useInterviewMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false },
    giveFeedback: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [{ id: 7, name: 'Daniel Nguyen' }] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const FUTURE_DATE = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const INTERVIEW: Interview = {
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: `${FUTURE_DATE}T10:00`, mode: 'video', location: 'https://meet', status: 'scheduled', rating: null, feedback: null,
  panelist_ids: [7], panelist_names: 'Daniel Nguyen', created_at: '',
};
const CREATE_TARGET = { mode: 'create' as const, candidateId: 1, candidateName: 'Nina Patel' };

beforeEach(() => vi.clearAllMocks());

describe('Schedule Interview', () => {
  it('shows what is missing and sends nothing', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a date')).toBeInTheDocument();
    expect(screen.getByText('Choose a time')).toBeInTheDocument();
    expect(screen.getByText('Choose how the interview will be held')).toBeInTheDocument();
    expect(screen.getByText('Choose at least one panel member')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the candidate as fixed and not editable', () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.getByLabelText(/Candidate/)).toHaveValue('Nina Patel');
    expect(screen.getByLabelText(/Candidate/)).toBeDisabled();
  });

  it('refuses a date and time that has already passed', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), '2020-01-01');
    await userEvent.type(screen.getByLabelText(/^Time/), '09:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already passed/)).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the server\'s message and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { location: 'Choose a reachable link.' })));
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Time/), '10:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a reachable link.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Reschedule Interview', () => {
  it('opens filled in from the existing interview', () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: INTERVIEW }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Date/)).toHaveValue(FUTURE_DATE);
    expect(screen.getByLabelText(/^Time/)).toHaveValue('10:00');
    expect(screen.getByLabelText(/Venue/)).toHaveValue('https://meet');
  });

  it('requires a rating before marking it completed, and sends the full payload once rated', async () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: INTERVIEW }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Status/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Completed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Rate the interview before marking it completed')).toBeInTheDocument();
    expect(state.update).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('combobox', { name: /Rating/ }));
    await userEvent.click(await screen.findByRole('option', { name: /5/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: {
        scheduled_at: `${FUTURE_DATE}T10:00`, mode: 'video', location: 'https://meet', panelist_ids: [7], status: 'completed', rating: 5, feedback: null,
      },
    }, expect.anything());
  });
});
