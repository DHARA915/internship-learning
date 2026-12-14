import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DeleteConfirmationDialog, type DeleteUsageGroup } from '@/components/common/DeleteConfirmationDialog';

const PROTECTED: DeleteUsageGroup[] = [{ key: 'candidates', label: 'Candidates', count: 2, items: [{ label: 'Maria Gomez', sublabel: 'maria@example.com' }, { label: 'Noah Bennett', sublabel: 'noah@example.com' }] }];
const RELATED: DeleteUsageGroup[] = [{ key: 'managers', label: 'Stage Managers', count: 1, items: [{ label: 'Olivia Bennett' }] }];

describe('DeleteConfirmationDialog: nothing depends on the record', () => {
  it('deletes once every acknowledgement is ticked, disabled until then', async () => {
    const onConfirm = vi.fn();
    render(<DeleteConfirmationDialog open recordLabel="Applied (Backend Engineer)" blocked={[]} onConfirm={onConfirm} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/has no other records depending on it/)).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(onConfirm).toHaveBeenCalled();
  });

  it('closes on Cancel without confirming', async () => {
    const onOpenChange = vi.fn();
    render(<DeleteConfirmationDialog open recordLabel="Applied (Backend Engineer)" blocked={[]} onConfirm={vi.fn()} onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('DeleteConfirmationDialog: related records to review', () => {
  it('shows the breakdown and expands a group\'s names on click', async () => {
    const zeroCountProtected: DeleteUsageGroup[] = [{ ...PROTECTED[0]!, count: 0 }];
    render(<DeleteConfirmationDialog open recordLabel="Applied (Backend Engineer)" blocked={zeroCountProtected} related={RELATED} onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Protected Records')).toBeInTheDocument();
    expect(screen.getByText('Other Related Records')).toBeInTheDocument();
    expect(screen.getByText('Stage Managers : 1')).toBeInTheDocument();
    expect(screen.queryByText('Olivia Bennett')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Stage Managers : 1/ }));
    expect(screen.getByText('Olivia Bennett')).toBeInTheDocument();
  });
});

describe('DeleteConfirmationDialog: something still depends on the record', () => {
  it('disables delete and explains what to do first, with no checkboxes to tick', () => {
    render(<DeleteConfirmationDialog open recordLabel="Applied (Backend Engineer)" blocked={PROTECTED} blockedHint="Move these candidates to another stage first."
      onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Move these candidates to another stage first.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});

describe('DeleteConfirmationDialog: loading the breakdown', () => {
  it('shows a loader and no footer action while loading', () => {
    render(<DeleteConfirmationDialog open loading recordLabel="Applied (Backend Engineer)" blocked={[]} onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
