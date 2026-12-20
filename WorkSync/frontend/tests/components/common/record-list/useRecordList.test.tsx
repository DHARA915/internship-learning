import { describe, expect, it, vi } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList, type RecordDetails } from '@/components/common/record-list';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';

type Position = { id: number; name: string; dept: string };

/** A settings list the way its pages build it: the hook's props and dialogs on the common `ListPage`. */
interface HarnessProps {
  rows?: Position[]; search?: string; noun?: string; plural?: string; grouped?: boolean; bulkSelect?: boolean;
  can: { create: boolean; edit: boolean; delete: boolean };
  onEdit?: (row: Position) => void; onDelete?: (ids: number[]) => Promise<unknown>; deleteUsage?: (ids: number[]) => Promise<DeleteUsage>;
  details?: RecordDetails<Position>;
}
function Harness({ rows = ROWS, search = '', noun = 'Job Position', plural, grouped, bulkSelect, can, onEdit = vi.fn(), onDelete = vi.fn(async () => undefined), deleteUsage, details }: HarnessProps) {
  const records = useRecordList<Position>({ listKey: 'test.positions', rows, loading: false, search, order: 'asc', noun, plural, description: 'Positions per department.', can, onEdit, onDelete, deleting: false, deleteUsage, details, grouped, bulkSelect });
  return (
    <ListPage<Position> title="Job Positions" {...records.listProps} loading={false} onCreate={can.create ? vi.fn() : undefined}
      primaryColumn={{ key: 'name', header: 'Job Position', sortKey: 'name' }} columns={[]} groupBy={grouped ? (row) => ({ key: row.dept, label: row.dept }) : undefined}>
      {records.dialogs}
    </ListPage>
  );
}

const wrap = (reactElement: ReactElement) => <QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>;
const render = (reactElement: ReactElement) => { const renderResult = rtlRender(wrap(reactElement)); return { ...renderResult, rerender: (next: ReactElement) => renderResult.rerender(wrap(next)) }; };

const ROWS: Position[] = [{ id: 1, name: 'Engineer', dept: 'Tech' }, { id: 2, name: 'Recruiter', dept: 'HR' }];
const all = { create: true, edit: true, delete: true };
const none = { create: false, edit: false, delete: false };

describe('useRecordList on ListPage', () => {
  it('shows the description above the list', () => {
    render(<Harness can={all} />);
    expect(screen.getByText('Positions per department.')).toBeInTheDocument();
  });

  it('asks before deleting, then deletes the row', async () => {
    const onDelete = vi.fn(async () => undefined);
    render(<Harness can={all} onDelete={onDelete} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Engineer' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this job position? This cannot be undone.');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith([1]);
  });

  it('uses the given plural for bulk delete', async () => {
    render(<Harness noun="Company" plural="companies" can={all} />);
    await userEvent.click(screen.getByRole('button', { name: 'Select (2)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete these 2 companies? This cannot be undone.');
  });

  it('hides Create, Select, Edit and Delete without permission', () => {
    render(<Harness can={none} />);
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('has no bulk selection when it is switched off or the list is grouped', () => {
    const { rerender } = render(<Harness can={all} bulkSelect={false} />);
    expect(screen.queryByRole('button', { name: /^Select/ })).not.toBeInTheDocument();
    rerender(<Harness can={all} grouped />);
    expect(screen.queryByRole('button', { name: /^Select/ })).not.toBeInTheDocument();
  });

  it('says what an empty search found', () => {
    render(<Harness rows={[]} search="zzz" noun="Company" plural="companies" can={all} />);
    expect(screen.getByText('No companies match "zzz"')).toBeInTheDocument();
  });

  it('opens a row details, moves with ‹ ›, and hides Edit / Delete without permission', async () => {
    const details: RecordDetails<Position> = { title: (row) => row.name, subtitle: (row) => row.dept, fields: (row) => [['Department', row.dept]] };
    const onEdit = vi.fn();
    const { rerender } = render(<Harness can={all} onEdit={onEdit} details={details} />);
    await userEvent.click(screen.getByText('Engineer'));
    const dialog = screen.getByRole('dialog', { name: 'Details' });
    expect(dialog).toHaveTextContent('Department :Tech');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Recruiter');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(ROWS[1]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<Harness can={none} details={details} />);
    await userEvent.click(screen.getByText('Engineer'));
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)$/ })).not.toBeInTheDocument();
  });

  it('with deleteUsage, shows the dependency breakdown and only deletes once every acknowledgement is ticked', async () => {
    const onDelete = vi.fn(async () => undefined);
    const deleteUsage = vi.fn(async () => ({ record_label: 'Engineer', blocked: [], related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How?' }, { label: 'Why?' }] }] }));
    render(<Harness can={all} onDelete={onDelete} deleteUsage={deleteUsage} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Engineer' }));
    expect(deleteUsage).toHaveBeenCalledWith([1]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Engineer');
    expect(dialog).toHaveTextContent('FAQs : 2');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(onDelete).toHaveBeenCalledWith([1]);
  });

  describe('pagination', () => {
    const many: Position[] = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Position ${String(index + 1).padStart(2, '0')}`, dept: 'Tech' }));

    it('has no footer while the list fits the smallest page size', () => {
      render(<Harness can={all} />);
      expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
    });

    it('shows ten rows at a time with page controls once the list is longer', async () => {
      render(<Harness rows={many} can={all} />);
      expect(screen.getByText('Position 10')).toBeInTheDocument();
      expect(screen.queryByText('Position 11')).not.toBeInTheDocument();
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
      expect(screen.getByText('Position 11')).toBeInTheDocument();
      expect(screen.queryByText('Position 10')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Last page' }));
      expect(screen.getByText('Position 25')).toBeInTheDocument();
      expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    });

    it('goes back to page 1 when the search changes', async () => {
      const { rerender } = render(<Harness rows={many} can={all} />);
      await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
      expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
      rerender(<Harness rows={many} search="Position" can={all} />);
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    it('does not cut a grouped list into pages (a group would be split)', () => {
      render(<Harness rows={many} grouped can={all} />);
      expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
    });
  });
});
