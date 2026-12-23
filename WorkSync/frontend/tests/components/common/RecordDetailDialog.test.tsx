import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('lets the footer buttons take a second line on a phone, so none sticks out of the window', () => {
    render(<RecordDetailDialog title="Details" onClose={vi.fn()} actions={[{ label: 'Move to In Progress', side: 'start', onClick: vi.fn() }, { label: 'Edit', onClick: vi.fn() }, { label: 'Delete', onClick: vi.fn() }]} />);
    expect(screen.getByRole('button', { name: 'Delete' }).parentElement).toHaveClass('max-md:flex-wrap');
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

describe('RecordDetailDialog: stepping with ‹ › without a flicker', () => {
  /** What the server still has to answer, by key: `answer('record 2')` lets that one arrive. */
  const waiting = new Map<string, { resolve: () => void; reject: (error: Error) => void }>();
  const ask = (key: string) => new Promise<string>((resolve, reject) => { waiting.set(key, { resolve: () => resolve(`${key} loaded`), reject }); });
  const answer = async (key: string) => { await waitFor(() => expect(waiting.has(key)).toBe(true)); await act(async () => { waiting.get(key)!.resolve(); }); };
  const pressed = vi.fn();

  /** A list inside the window, asked for on its own (subtasks, stages, a leave history ...). */
  function Inner({ id }: { id: number }) {
    const inner = useQuery({ queryKey: ['inner', id], queryFn: () => ask(`inner ${id}`) });
    return <p>{inner.isPending ? 'Loading inner' : inner.data}</p>;
  }
  /** A page whose window loads the open record itself, and a list that is only asked for once the record is there. */
  function Page() {
    const [id, setId] = useState<number | null>(1);
    const record = useQuery({ queryKey: ['record', id], queryFn: () => ask(`record ${id}`), enabled: id !== null, retry: false });
    if (id === null) return <p>Closed</p>;
    return (
      <RecordDetailDialog title={`Record ${id}`} onClose={() => setId(null)} nav={{ ids: [1, 2, 3], current: id, onNavigate: setId }} actions={[{ label: 'Edit', onClick: () => pressed(id) }]}>
        {record.isPending ? <p>Loading record</p> : record.isError ? <p role="alert">{record.error.message}</p> : <><p>{record.data}</p><Inner id={id} /></>}
      </RecordDetailDialog>
    );
  }
  const openFirst = async () => {
    render(<QueryClientProvider client={new QueryClient()}><Page /></QueryClientProvider>);
    await answer('record 1');
    await answer('inner 1');
    await screen.findByText('inner 1 loaded');
  };
  const next = () => userEvent.click(screen.getByRole('button', { name: 'Next' }));
  /** The record on screen (the one being loaded beside it is hidden). */
  const onScreen = () => screen.getByRole('dialog').querySelector('[aria-busy="true"]') as HTMLElement | null;

  beforeEach(() => { waiting.clear(); pressed.mockClear(); });

  it('keeps the previous record, title and buttons included, until the next one and the list inside it have arrived', async () => {
    await openFirst();
    await next();
    expect(screen.getByRole('dialog', { name: 'Record 1' })).toBeInTheDocument();
    expect(onScreen()).toHaveTextContent('record 1 loaded');
    await answer('record 2');
    expect(await screen.findByText('Loading inner')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Record 1' })).toBeInTheDocument();
    expect(onScreen()).toHaveTextContent('inner 1 loaded');
    await answer('inner 2');
    expect(await screen.findByRole('dialog', { name: 'Record 2' })).toHaveTextContent('record 2 loadedinner 2 loaded');
    expect(onScreen()).toBeNull();
    expect(screen.queryByText('record 1 loaded')).not.toBeInTheDocument();
  });

  it('the kept record cannot be acted on, and the buttons belong to the new one once it is shown', async () => {
    await openFirst();
    await next();
    expect(screen.getByRole('button', { name: 'Edit' }).closest('[inert]')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(pressed).not.toHaveBeenCalled();
    await answer('record 2');
    await answer('inner 2');
    await screen.findByRole('dialog', { name: 'Record 2' });
    expect(screen.getByRole('button', { name: 'Edit' }).closest('[inert]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(pressed).toHaveBeenCalledWith(2);
  });

  it('stepping on before the next one arrived goes straight to the last one asked for', async () => {
    await openFirst();
    await next();
    await next();
    expect(screen.getByRole('dialog', { name: 'Record 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await answer('record 3');
    await answer('inner 3');
    expect(await screen.findByRole('dialog', { name: 'Record 3' })).toHaveTextContent('inner 3 loaded');
  });

  it('stepping back before the next one arrived simply stays on the record', async () => {
    await openFirst();
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('dialog', { name: 'Record 1' })).toHaveTextContent('inner 1 loaded');
    expect(onScreen()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(pressed).toHaveBeenCalledWith(1);
  });

  it('a window with nothing to load goes straight to the next record', async () => {
    function Plain() {
      const [id, setId] = useState(1);
      return <RecordDetailDialog title={`Record ${id}`} onClose={vi.fn()} nav={{ ids: [1, 2], current: id, onNavigate: setId }} actions={[{ label: 'Edit', onClick: () => pressed(id) }]} />;
    }
    render(<Plain />);
    await next();
    expect(screen.getByRole('dialog', { name: 'Record 2' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(pressed).toHaveBeenCalledWith(2);
  });

  it('a record already loaded is shown at once', async () => {
    await openFirst();
    await next();
    await answer('record 2');
    await answer('inner 2');
    await screen.findByRole('dialog', { name: 'Record 2' });
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByRole('dialog', { name: 'Record 1' })).toHaveTextContent('inner 1 loaded');
  });

  it('shows the error when the next record cannot be loaded, and can still be closed while waiting', async () => {
    await openFirst();
    await next();
    await waitFor(() => expect(waiting.has('record 2')).toBe(true));
    await act(async () => { waiting.get('record 2')!.reject(new Error('This record no longer exists.')); });
    await screen.findByRole('dialog', { name: 'Record 2' });
    expect(screen.getByRole('alert')).toHaveTextContent('This record no longer exists.');
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByText('Closed')).toBeInTheDocument();
  });
});
