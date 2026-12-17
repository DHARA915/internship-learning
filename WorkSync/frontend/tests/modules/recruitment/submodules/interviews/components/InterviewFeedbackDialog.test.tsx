import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { InterviewFeedbackDialog } from '@/modules/recruitment/submodules/interviews/components/InterviewFeedbackDialog';
import type { Interview } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ giveFeedback: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useInterviews', () => ({
  useInterviewMutations: () => ({ giveFeedback: { mutate: state.giveFeedback, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const INTERVIEW: Interview = {
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: '2027-03-01T10:00', ends_at: '2027-03-01T11:00', mode: 'video', location: 'https://meet', status: 'scheduled',
  panelist_ids: [7, 8], panelist_names: 'Daniel Nguyen, Sam Lee', panelists: [{ employee_id: 7, employee_name: 'Daniel Nguyen' }, { employee_id: 8, employee_name: 'Sam Lee' }], feedbacks: [], feedback_count: 0, my_feedback: null, created_at: '', can: { edit: false, cancel: false, feedback: true, delete: false, see_all_feedback: false },
};

beforeEach(() => vi.clearAllMocks());

describe('Give Feedback', () => {
  it('shows the candidate and schedule, read-only', () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    expect(screen.getByLabelText(/Candidate/)).toHaveValue('Nina Patel');
    expect(screen.getByLabelText(/Candidate/)).toBeDisabled();
  });

  it('requires a rating', async () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a rating')).toBeInTheDocument();
    expect(state.giveFeedback).not.toHaveBeenCalled();
  });

  it('sends the member\'s own rating and words, nothing about the status, the schedule or the panel', async () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Give Your Feedback' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Rating/ }));
    await userEvent.click(await screen.findByRole('option', { name: /5/ }));
    await userEvent.type(screen.getByLabelText(/^Feedback$/), 'Strong on fundamentals.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.giveFeedback).toHaveBeenCalledWith({ id: 1, body: { rating: 5, feedback: 'Strong on fundamentals.' } }, expect.anything());
    expect(screen.queryByRole('combobox', { name: /^Status/ })).not.toBeInTheDocument();
  });

  it('opens with the member\'s earlier feedback so they can update it', () => {
    render(<InterviewFeedbackDialog interview={{ ...INTERVIEW, my_feedback: { rating: 4, feedback: 'Good communicator.' } }} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Update Your Feedback' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Feedback$/)).toHaveValue('Good communicator.');
  });

  it('shows the server\'s message and stays open', async () => {
    state.giveFeedback.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { feedback: 'This interview was cancelled.' })));
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Rating/ }));
    await userEvent.click(await screen.findByRole('option', { name: /3/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This interview was cancelled.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
