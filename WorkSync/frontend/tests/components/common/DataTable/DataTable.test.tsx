import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from '@/components/common/DataTable/DataTable';
import { swapIds } from '@/components/common/DataTable/swapIds';

type Row = { id: number; name: string; city: string | null };
const rows: Row[] = [{ id: 1, name: 'Ada', city: 'London' }, { id: 2, name: 'Linus', city: null }];

describe('DataTable', () => {
  it('renders columns, "None" for empty cells, sorting and selection', async () => {
    const onSort = vi.fn();
    const onToggle = vi.fn();
    render(
      <DataTable<Row> rows={rows} columns={[{ key: 'name', header: 'Name', sortKey: 'name' }, { key: 'city', header: 'City' }]}
        sort={{ key: 'name', order: 'asc' }} onSort={onSort}
        selection={{ selected: new Set([1]), onToggle, onTogglePage: vi.fn(), label: (row) => row.name }} />,
    );
    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(screen.getByRole('columnheader', { name: 'Name' }));
    expect(onSort).toHaveBeenCalledWith('name');
    expect(screen.getByLabelText('Select Ada')).toBeChecked();
    await userEvent.click(screen.getByLabelText('Select Linus'));
    expect(onToggle).toHaveBeenCalledWith(2);
    expect(screen.getByLabelText('Select all on this page')).toHaveProperty('indeterminate', true);
  });

  it('shows the empty state when there are no rows', () => {
    render(<DataTable<Row> rows={[]} columns={[]} empty={<p>Nothing here</p>} />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('draws the row state as a left edge on the first cell, with or without a selection column', () => {
    const accent = (row: Row) => (row.id === 1 ? 'border-l-online' : 'border-l-destructive');
    const { rerender } = render(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[{ key: 'city', header: 'City' }]} rowAccent={accent} />);
    expect(screen.getByText('Ada').closest('td')).toHaveClass('border-l-4', 'border-l-online');
    expect(screen.getByText('Linus').closest('td')).toHaveClass('border-l-4', 'border-l-destructive');
    rerender(<DataTable<Row> rows={rows} columns={[{ key: 'name', header: 'Name' }]} rowAccent={accent} />);
    expect(screen.getByText('Ada').closest('td')).toHaveClass('border-l-online');
    rerender(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[]} rowAccent={accent}
      selection={{ selected: new Set<number>(), onToggle: vi.fn(), onTogglePage: vi.fn(), label: (row) => row.name }} />);
    expect(screen.getByLabelText('Select Ada').closest('td')).toHaveClass('border-l-online');
    expect(screen.getByText('Ada').closest('td')).not.toHaveClass('border-l-4');
  });
});

describe('DataTable reordering', () => {
  it('shows a drag handle per row only when onReorderRows is given', () => {
    const { rerender } = render(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[{ key: 'city', header: 'City' }]} onReorderRows={vi.fn()} />);
    expect(screen.getAllByLabelText('Drag to reorder')).toHaveLength(2);
    rerender(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[{ key: 'city', header: 'City' }]} />);
    expect(screen.queryByLabelText('Drag to reorder')).not.toBeInTheDocument();
  });

  it('still calls onRowClick when a row is clicked while reordering is on', async () => {
    const onRowClick = vi.fn();
    render(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[{ key: 'city', header: 'City' }]} onReorderRows={vi.fn()} onRowClick={onRowClick} />);
    await userEvent.click(screen.getByText('Linus'));
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);
  });

  it('reordering rows are plain when no onRowClick is given', () => {
    render(<DataTable<Row> rows={rows} primaryColumn={{ key: 'name', header: 'Name' }} columns={[{ key: 'city', header: 'City' }]} onReorderRows={vi.fn()} />);
    expect(screen.getByText('Ada').closest('tr')).not.toHaveClass('cursor-pointer');
    // Dropping a row onto another (dnd-kit) needs real layout: covered by the browser e2e.
  });
});

describe('DataTable groups', () => {
  const rows = [{ id: 1, day: 'Monday', shift: 'Regular' }, { id: 2, day: 'Tuesday', shift: 'Regular' }, { id: 3, day: 'Monday', shift: 'Night' }];
  it('shows rows under collapsible groups with counts, the first one open', async () => {
    render(<DataTable rows={rows} columns={[{ key: 'day', header: 'Day' }]} groupBy={(row) => ({ key: row.shift, label: row.shift })} />);
    expect(screen.getByRole('button', { name: /Regular/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /Night/ })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByText('Monday')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: /Night/ }));
    expect(screen.getAllByText('Monday')).toHaveLength(2);
  });
});

describe('swapIds (dropping a dragged row on another)', () => {
  it('swaps the two places and leaves every other row where it was', () => {
    expect(swapIds([1, 2, 3, 4, 5], 0, 3)).toEqual([4, 2, 3, 1, 5]);
    expect(swapIds([1, 2, 3, 4, 5], 4, 1)).toEqual([1, 5, 3, 4, 2]);
  });

  it('does not change the list it is given', () => {
    const ids = [1, 2, 3];
    swapIds(ids, 0, 2);
    expect(ids).toEqual([1, 2, 3]);
  });
});
