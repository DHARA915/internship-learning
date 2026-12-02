import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from './DataTable';

type Row = { id: number; name: string; city: string | null };
const rows: Row[] = [{ id: 1, name: 'Ada', city: 'London' }, { id: 2, name: 'Linus', city: null }];

describe('DataTable', () => {
  it('renders columns, "None" for empty cells, sorting and selection', async () => {
    const onSort = vi.fn();
    const onToggle = vi.fn();
    render(
      <DataTable<Row> rows={rows} columns={[{ key: 'name', header: 'Name', sortKey: 'name' }, { key: 'city', header: 'City' }]}
        sort={{ key: 'name', order: 'asc' }} onSort={onSort}
        selection={{ selected: new Set([1]), onToggle, onTogglePage: vi.fn(), label: (r) => r.name }} />,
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
});
