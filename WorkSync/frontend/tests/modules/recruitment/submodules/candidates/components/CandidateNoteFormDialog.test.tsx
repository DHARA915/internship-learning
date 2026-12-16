import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CandidateNoteFormDialog } from '@/modules/recruitment/submodules/candidates/components/CandidateNoteFormDialog';

const state = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({
  useCandidateNoteMutations: () => ({ add: { mutateAsync: state.add, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const noteBox = () => screen.getByRole('textbox');

beforeEach(() => { vi.clearAllMocks(); state.add.mockResolvedValue(undefined); });

describe('CandidateNoteFormDialog keeps a draft', () => {
  it('brings back a note that was typed and closed without saving', async () => {
    const { rerender, unmount } = render(<CandidateNoteFormDialog candidateId={1} open onClose={onClose} />);
    await userEvent.type(noteBox(), 'Strong on system design');
    rerender(<CandidateNoteFormDialog candidateId={1} open={false} onClose={onClose} />);
    unmount();

    render(<CandidateNoteFormDialog candidateId={1} open onClose={onClose} />);
    expect(noteBox()).toHaveValue('Strong on system design');
  });

  it('keeps the draft apart per candidate', async () => {
    const first = render(<CandidateNoteFormDialog candidateId={1} open onClose={onClose} />);
    await userEvent.type(noteBox(), 'About candidate one');
    first.unmount();

    render(<CandidateNoteFormDialog candidateId={2} open onClose={onClose} />);
    expect(noteBox()).toHaveValue('');
  });

  it('starts empty again after the note is saved', async () => {
    const first = render(<CandidateNoteFormDialog candidateId={1} open onClose={onClose} />);
    await userEvent.type(noteBox(), 'Follow up on Friday');
    await userEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(state.add).toHaveBeenCalledWith('Follow up on Friday');
    first.unmount();

    render(<CandidateNoteFormDialog candidateId={1} open onClose={onClose} />);
    expect(noteBox()).toHaveValue('');
  });
});
