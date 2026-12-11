import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '@/components/ui/alert-dialog';

describe('ConfirmDialog', () => {
  it('asks the question with OK and Cancel (Horilla style)', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<ConfirmDialog open message="Are you sure you want to delete this schedule?" onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this schedule?');
    await userEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows a title and custom label when given, and blocks both buttons while busy', () => {
    render(<ConfirmDialog open title="Discard changes?" confirmLabel="Discard" busy message="Unsaved changes will be lost." onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Discard changes?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});
