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
  scheduled_at: '2027-03-01T10:00', ends_at: '2027-03-01T11:00', mode: 'video', location: 'https://meet', status: 'scheduled', rating: null, feedback: null,
  panelist_ids: [7], panelist_names: 'Daniel Nguyen', created_at: '', can: { edit: false, feedback: true, delete: false },
};

beforeEach(() => vi.clearAllMocks());

describe('Give Feedback', () => {
  it('shows the candidate and schedule, read-only', () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    expect(screen.getByLabelText(/Candidate/)).toHaveValue('Nina Patel');
    expect(screen.getByLabelText(/Candidate/)).toBeDisabled();
  });

  it('requires a rating before marking it completed', async () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Status/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Completed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Rate the interview before marking it completed')).toBeInTheDocument();
    expect(state.giveFeedback).not.toHaveBeenCalled();
  });

  it('sends the exact outcome, nothing about the schedule or panel', async () => {
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Rating/ }));
    await userEvent.click(await screen.findByRole('option', { name: /5/ }));
    await userEvent.type(screen.getByLabelText(/^Feedback$/), 'Strong on fundamentals.');
    await userEvent.click(screen.getByRole('combobox', { name: /^Status/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Completed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.giveFeedback).toHaveBeenCalledWith({
      id: 1, body: { status: 'completed', rating: 5, feedback: 'Strong on fundamentals.' },
    }, expect.anything());
  });

  it('shows the server\'s message and stays open', async () => {
    state.giveFeedback.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { feedback: 'This interview was cancelled.' })));
    render(<InterviewFeedbackDialog interview={INTERVIEW} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This interview was cancelled.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
