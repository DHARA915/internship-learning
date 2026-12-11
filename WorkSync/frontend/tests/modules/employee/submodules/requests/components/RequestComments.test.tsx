import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { RequestComments } from '@/modules/employee/submodules/requests/components/RequestComments';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const onAdd = vi.fn();
const show = (readOnly = false) => render(<RequestComments open emptyTitle="No comments yet" comments={[]} loading={false} adding={false} onAdd={onAdd} readOnly={readOnly} onClose={vi.fn()} />);
beforeEach(() => { vi.clearAllMocks(); onAdd.mockResolvedValue({}); });

describe('Request comments', () => {
  it('asks for a comment first when the box is empty and sends nothing', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(toast.info).toHaveBeenCalledWith('Write a comment first.');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('sends the trimmed comment, says so, and empties the box', async () => {
    show();
    await userEvent.type(screen.getByLabelText('Add Comments'), '  Please approve ');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith('Please approve');
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Comment added.'));
    expect(screen.getByLabelText('Add Comments')).toHaveValue('');
  });

  it('a closed request can be read but not commented on', () => {
    show(true);
    expect(screen.queryByLabelText('Add Comments')).not.toBeInTheDocument();
    expect(screen.getByText(/can be viewed but no new comments/)).toBeInTheDocument();
  });
});
