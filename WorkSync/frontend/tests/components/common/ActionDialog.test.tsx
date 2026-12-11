import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionDialog } from '@/components/common/ActionDialog';
import { rejectPrompt } from '@/components/common/actionText';

describe('ActionDialog: a plain confirmation', () => {
  it('asks the question with OK and Cancel (Horilla style)', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<ActionDialog open message="Are you sure you want to delete this schedule?" onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this schedule?');
    await userEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows a title and custom label when given, and blocks both buttons while busy', () => {
    render(<ActionDialog open title="Discard changes?" confirmLabel="Discard" busy message="Unsaved changes will be lost." onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Discard changes?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});

describe('ActionDialog: confirmation and a reason in one window', () => {
  const show = (count = 1, reason = { label: 'Reject Reason' } as { label: string; required?: boolean }) => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<ActionDialog open {...rejectPrompt(count)} confirmLabel="Reject" tone="danger" reason={reason} onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    return { onConfirm, onOpenChange };
  };

  it('asks to be sure and for the reason together, and sends nothing without a reason', async () => {
    const { onConfirm } = show();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByText(/Are you sure you want to reject this request\? The employee will see your reason\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Reason is required')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sends the trimmed reason when the action button is pressed, with no second confirmation', async () => {
    const { onConfirm } = show();
    await userEvent.type(screen.getByRole('textbox', { name: /Reject Reason/ }), '  Busy week  ');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onConfirm).toHaveBeenCalledWith('Busy week');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('says how many are rejected together, and Cancel closes without sending', async () => {
    const { onConfirm, onOpenChange } = show(3);
    expect(screen.getByRole('dialog', { name: 'Reject 3 Requests' })).toBeInTheDocument();
    expect(screen.getByText(/reject these 3 requests/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('an optional reason can be left empty', async () => {
    const { onConfirm } = show(1, { label: 'Note', required: false });
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onConfirm).toHaveBeenCalledWith('');
  });
});
