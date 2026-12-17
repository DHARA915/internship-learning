import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RecordDetailDialog, type DetailAction } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';

const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe('RecordDetailDialog', () => {
  it('shows the title, the heading and the facts, and says "-" for an empty stacked fact', () => {
    render(<RecordDetailDialog title="Annual Leave · 2027-01-04" onClose={vi.fn()} heading={{ title: 'Priya Raman' }}
      facts={[{ label: 'Leave Type', value: 'Annual Leave' }, { label: 'Decided By', value: null }]} />);
    expect(screen.getByRole('dialog', { name: 'Annual Leave · 2027-01-04' })).toBeInTheDocument();
    expect(screen.getByText('Priya Raman')).toBeInTheDocument();
    expect(screen.getByText('Decided By').nextSibling).toHaveTextContent('-');
  });

  it('size xl is wide enough to hold a whole list (a job\'s recruitments) without side scrolling', () => {
    render(<RecordDetailDialog title="Backend Engineer" size="xl" onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Backend Engineer' })).toHaveClass('w-[1040px]');
  });

  it('each layout keeps its own wording for an empty value', () => {
    const facts = [{ label: 'Note', value: '' }];
    const { rerender } = render(<RecordDetailDialog title="Details" layout="inline" onClose={vi.fn()} facts={facts} />);
    expect(screen.getByText('None')).toBeInTheDocument();
    rerender(<RecordDetailDialog title="Details" layout="table" onClose={vi.fn()} facts={facts} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('shows an avatar, a subtitle and a note when the heading has them', () => {
    render(<RecordDetailDialog title="Details" onClose={vi.fn()} heading={{ look: 'person', avatar: { src: null, name: 'Priya Raman' }, title: 'Priya Raman (EMP0003)', subtitle: 'Sales / Executive', note: <p>Archived</p> }} />);
    expect(screen.getByText('Priya Raman (EMP0003)')).toBeInTheDocument();
    expect(screen.getByText('Sales / Executive')).toBeInTheDocument();
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.getByText('PR')).toBeInTheDocument();
  });

  it('steps through the list with ‹ ›, and the ends have nothing to step to', async () => {
    const onNavigate = vi.fn();
    const { rerender } = render(<RecordDetailDialog title="Details" onClose={vi.fn()} nav={detailNav(rows, rows[1]!, onNavigate)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onNavigate).toHaveBeenCalledWith(3);
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onNavigate).toHaveBeenLastCalledWith(1);
    rerender(<RecordDetailDialog title="Details" onClose={vi.fn()} nav={detailNav(rows, rows[0]!, onNavigate)} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    rerender(<RecordDetailDialog title="Details" onClose={vi.fn()} nav={detailNav(rows, rows[2]!, onNavigate)} />);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('puts the actions in the footer, skips the ones left out, and calls back when one is pressed', async () => {
    const approve = vi.fn();
    const remove = vi.fn();
    const actions: (DetailAction | false)[] = [
      { label: 'Approve', tone: 'success', onClick: approve },
      false,
      { label: 'Delete', variant: 'destructive', disabled: true, onClick: remove },
    ];
    render(<RecordDetailDialog title="Details" onClose={vi.fn()} actions={actions} actionsLayout="grid" />);
    expect(screen.getAllByRole('button').filter((button) => ['Approve', 'Delete'].includes(button.textContent ?? ''))).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(approve).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Approve' })).toHaveClass('bg-success');
  });

  it('an action with side "start" sits at the left of the footer; the others stay at the right', () => {
    render(<RecordDetailDialog title="Details" onClose={vi.fn()} actions={[{ label: 'Move to Interview', side: 'start', onClick: vi.fn() }, { label: 'Edit', onClick: vi.fn() }]} />);
    expect(screen.getByRole('button', { name: 'Move to Interview' })).toHaveClass('mr-auto');
    expect(screen.getByRole('button', { name: 'Edit' })).not.toHaveClass('mr-auto');
  });

  it('has no footer without actions, and keeps an empty footer when an empty list is given', () => {
    const { rerender } = render(<RecordDetailDialog title="Details" onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelectorAll('.px-5.pt-2.pb-5')).toHaveLength(0);
    rerender(<RecordDetailDialog title="Details" onClose={vi.fn()} actions={[]} />);
    expect(screen.getByRole('dialog').querySelectorAll('.px-5.pt-2.pb-5')).toHaveLength(1);
  });

  it('shows the extra content after the facts and closes with Close', async () => {
    const onClose = vi.fn();
    render(<RecordDetailDialog title="Details" onClose={onClose} facts={[{ label: 'A', value: '1' }]}><section aria-label="More">Extra</section></RecordDetailDialog>);
    expect(within(screen.getByRole('dialog')).getByLabelText('More')).toHaveTextContent('Extra');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('factsFromColumns', () => {
  it('takes a label and value from each column: its cell, else its text, else the field', () => {
    const row = { id: 1, name: 'Casual', days: 6 };
    const facts = factsFromColumns<typeof row>([
      { key: 'name', header: 'Name' },
      { key: 'days', header: 'Days', text: (item) => `${item.days} days` },
      { key: 'x', header: 'Custom', cell: () => 'cell value' },
      undefined,
    ], row);
    expect(facts).toEqual([{ label: 'Name', value: 'Casual' }, { label: 'Days', value: '6 days' }, { label: 'Custom', value: 'cell value' }]);
  });
});
