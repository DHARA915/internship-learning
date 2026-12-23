import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ListPage } from '@/components/common/ListPage';
import { RowActionButton } from '@/components/common/DataTable';

const state = vi.hoisted(() => ({ live: vi.fn() }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/hooks/queries/auth/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
type Row = { id: number; name: string; city: string; code: string };
const rows: Row[] = [{ id: 1, name: 'Ann', city: 'Pune', code: 'A1' }];
const primaryColumn = { key: 'name', header: 'Name', text: (row: Row) => row.name };
const columns = [{ key: 'city', header: 'City', text: (row: Row) => row.city }, { key: 'code', header: 'Code', text: (row: Row) => row.code }];
const props = { title: 'People', rows, loading: false, primaryColumn, columns, emptyTitle: 'Nobody' };

beforeEach(() => vi.clearAllMocks());

describe('ListPage', () => {
  it('shows the title, the rows and the empty state', () => {
    render(<ListPage<Row> {...props} />);
    expect(screen.getByRole('heading', { name: 'People' })).toBeInTheDocument();
    expect(screen.getByText('Pune')).toBeInTheDocument();
  });

  it('on a phone the search box shares the full width with the buttons; a toolbar without a search box stays beside the title', () => {
    const { rerender } = render(<ListPage<Row> {...props} searchText="" onSearch={vi.fn()} onOpenFilter={vi.fn()} onCreate={vi.fn()} />);
    const toolbar = screen.getByRole('button', { name: 'Create' }).parentElement!;
    expect(toolbar).toContainElement(screen.getByRole('searchbox'));
    expect(toolbar).toHaveClass('max-md:has-[input[type=search]]:w-full');
    rerender(<QueryClientProvider client={new QueryClient()}><ListPage<Row> {...props} onCreate={vi.fn()} /></QueryClientProvider>);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create' }).parentElement).not.toHaveClass('max-md:w-full');
  });

  it('says so when there are no rows', () => {
    render(<ListPage<Row> {...props} rows={[]} />);
    expect(screen.getByText('Nobody')).toBeInTheDocument();
  });

  it('follows the live topic it is given, and none when it is given none', () => {
    render(<ListPage<Row> {...props} live={{ topic: 'assets', queryKey: ['assets'] }} />);
    expect(state.live).toHaveBeenLastCalledWith('assets', ['assets'], true);
  });

  it('follows nothing when it is given no live topic', () => {
    render(<ListPage<Row> {...props} />);
    expect(state.live).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), false);
  });

  it('has no column chooser without a columnsKey', () => {
    render(<ListPage<Row> {...props} />);
    expect(screen.queryByRole('button', { name: 'Show or hide columns' })).not.toBeInTheDocument();
  });

  it('offers the column chooser with a columnsKey, and keeps the hidden columns out of the grid', () => {
    render(<ListPage<Row> {...props} columnsKey="test.people" hiddenColumns={['code']} rowActions={() => <span>actions</span>} />);
    expect(screen.getByRole('button', { name: 'Show or hide columns' })).toBeInTheDocument();
    expect(screen.getByText('Pune')).toBeInTheDocument();
    expect(screen.queryByText('A1')).not.toBeInTheDocument();
  });

  it('hides the Actions column while no row has an action, and the chooser can show it', async () => {
    render(<ListPage<Row> {...props} columnsKey="test.people" rowActions={() => <>{false}</>} />);
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show or hide columns' }));
    expect(screen.getByRole('checkbox', { name: 'Show Actions' })).not.toBeChecked();
  });

  it('shows the Actions column when a row has an action', () => {
    render(<ListPage<Row> {...props} columnsKey="test.people" rowActions={() => <RowActionButton label="Edit Ann" />} />);
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
  });
});
