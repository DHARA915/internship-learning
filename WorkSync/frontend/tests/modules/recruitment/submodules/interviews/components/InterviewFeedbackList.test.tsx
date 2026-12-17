import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InterviewFeedbackList } from '@/modules/recruitment/submodules/interviews/components/InterviewFeedbackList';
import type { Interview } from '@/modules/recruitment';

const interview = (patch: Partial<Interview> = {}): Interview => ({
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: '2027-03-01T10:00', ends_at: '2027-03-01T11:00', mode: 'video', location: null, status: 'scheduled',
  panelist_ids: [7, 8], panelist_names: 'Daniel Nguyen, Sam Lee', panelists: [{ employee_id: 7, employee_name: 'Daniel Nguyen' }, { employee_id: 8, employee_name: 'Sam Lee' }],
  feedbacks: [{ employee_id: 7, employee_name: 'Daniel Nguyen', rating: 4, feedback: 'Strong on fundamentals.', updated_at: '2027-03-01T11:30' }],
  feedback_count: 1, my_feedback: null, created_at: '', can: { edit: false, cancel: false, feedback: false, delete: false, see_all_feedback: true }, ...patch,
});

describe('Panel feedback', () => {
  it('HR sees each panel member\'s own feedback, and who has not given theirs yet', () => {
    render(<InterviewFeedbackList interview={interview()} />);
    expect(screen.getByRole('heading', { name: 'Panel Feedback (1 of 2 given)' })).toBeInTheDocument();
    expect(screen.getByText('Strong on fundamentals.')).toBeInTheDocument();
    expect(screen.getByText('Sam Lee')).toBeInTheDocument();
    expect(screen.getByText('Not given yet')).toBeInTheDocument();
  });

  it('a panel member sees only their own feedback, never the others\'', () => {
    render(<InterviewFeedbackList interview={interview({ can: { edit: false, cancel: false, feedback: true, delete: false, see_all_feedback: false } })} />);
    expect(screen.getByRole('heading', { name: 'Your Feedback' })).toBeInTheDocument();
    expect(screen.getByText('Strong on fundamentals.')).toBeInTheDocument();
    expect(screen.queryByText('Sam Lee')).not.toBeInTheDocument();
  });

  it('a panel member who has not written yet is told so', () => {
    render(<InterviewFeedbackList interview={interview({ feedbacks: [], can: { edit: false, cancel: false, feedback: true, delete: false, see_all_feedback: false } })} />);
    expect(screen.getByText('You have not given your feedback yet.')).toBeInTheDocument();
  });
});
