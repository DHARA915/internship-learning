import type { ComponentProps, ReactNode } from 'react';
import type { QueryKey } from '@tanstack/react-query';
import { ListFilter, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { SearchInput } from '@/components/common/SearchInput';
import { AppliedFilters, type AppliedFilter } from '@/components/common/FilterDrawer';
import { cn } from '@/lib/cn';
import { PageTitle } from '@/components/common/PageTitle';
import type { LiveTopic } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useColumnLayout } from '@/hooks/common/useColumnLayout';
import { ColumnChooser } from '@/components/common/ColumnChooser';

/** Row checkboxes of the grid: the selected ids, the toggles, and the label a screen reader hears. */
interface RowSelection<T extends { id: number }> { selected: Set<number>; onToggle: (id: number) => void; onTogglePage: () => void; label?: (row: T) => string }

interface ListPageProps<T extends { id: number }> {
  title: string;
  /** The live topic and query key this list follows: it reloads when anyone changes something there. */
  live?: { topic: LiveTopic; queryKey: QueryKey };
  /** Preference key to save the user's chosen columns under: shows the column chooser in the Actions header. */
  columnsKey?: string;
  /** Columns of the chooser that start hidden (the user can show them). */
  hiddenColumns?: string[];
  /** Inside another page (the employee profile's Leave tab): no heading of its own, the tools sit on the right. */
  embedded?: boolean;
  searchText?: string;
  onSearch?: (text: string) => void;
  /** Filter button with the number of applied filters; the drawer itself is passed as a child. */
  onOpenFilter?: () => void;
  filters?: AppliedFilter[];
  onRemoveFilter?: (key: string) => void;
  onClearFilters?: () => void;
  /** Shown only to people who may create. */
  createLabel?: string;
  onCreate?: () => void;
  rows: T[];
  loading: boolean;
  error?: Error | null;
  onRetry?: () => void;
  columns: DataTableColumn<T>[];
  primaryColumn?: DataTableColumn<T>;
  rowActions?: (row: T) => ReactNode;
  actionsWidth?: number;
  /** Clicking a row opens its details window. */
  onRowClick?: (row: T) => void;
  emptyTitle: string;
  /** The legend chips above the grid (`QuickFilters`), on the right. */
  quickFilters?: ReactNode;
  /** A strip of cards under the title bar (My Leave Requests: the balances). */
  summary?: ReactNode;
  /** Tabs between the title bar and the grid (Leave Balance: My Balance / Team Balance). */
  tabs?: ReactNode;
  /** Row checkboxes (pinned left) for the lists that decide many at once. */
  selection?: RowSelection<T>;
  /** The "Select (N)" bar above the grid, with its bulk buttons. */
  selectionBar?: ReactNode;
  /** Below the grid, for a paged list. */
  pagination?: ReactNode;
  /** Dialogs and drawers of the page. */
  children?: ReactNode;
}

type GridProps<T extends { id: number }> = ComponentProps<typeof DataTable<T>> & { columnsKey?: string; hiddenColumns?: string[] };

/** The grid; with a `columnsKey` the user can hide and reorder its columns (saved per user), through the column chooser in the Actions header. */
function Grid<T extends { id: number }>({ columnsKey, hiddenColumns, ...table }: GridProps<T>) {
  return columnsKey ? <ChoosableGrid<T> columnsKey={columnsKey} hiddenColumns={hiddenColumns} {...table} /> : <DataTable<T> {...table} />;
}

function ChoosableGrid<T extends { id: number }>({ columnsKey, hiddenColumns, ...table }: GridProps<T> & { columnsKey: string }) {
  const layout = useColumnLayout(table.columns, columnsKey, hiddenColumns);
  return <DataTable<T> {...table} columns={layout.columns} actionsHeader={table.primaryColumn ? <ColumnChooser {...layout.chooser} locked={table.primaryColumn} /> : undefined} />;
}

/**
 * The list page shell (Leave, Assets ...): title, search, filter and create buttons, applied filters, the Horilla data grid with its row
 * actions, and the empty / error states. Each page brings its own columns, actions and dialogs.
 */
export function ListPage<T extends { id: number }>({
  title, live, columnsKey, hiddenColumns, embedded = false, searchText, onSearch, onOpenFilter, filters = [], onRemoveFilter, onClearFilters, createLabel, onCreate, rows, loading, error, onRetry, columns, primaryColumn, rowActions, actionsWidth, onRowClick, emptyTitle, summary, tabs, quickFilters, selection, selectionBar, pagination, children,
}: ListPageProps<T>) {
  useLiveRefresh(live?.topic ?? 'attendance', live?.queryKey ?? [], !!live);
  return (
    <div>
      {!embedded && <PageTitle value={title} />}
      <div className={cn('flex flex-wrap items-center gap-3', embedded ? 'mb-3 justify-end' : 'mb-6 justify-between')}>
        {!embedded && <h1 className="text-lg font-semibold">{title}</h1>}
        <div className="flex flex-wrap items-center gap-2">
          {onSearch && <SearchInput value={searchText ?? ''} onChange={onSearch} />}
          {onOpenFilter && (
            <Button variant="outline" onClick={onOpenFilter}>
              <ListFilter className="size-4" /> Filter
              {filters.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filters.length}</span>}
            </Button>
          )}
          {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> {createLabel ?? 'Create'}</Button>}
        </div>
      </div>
      {summary}
      {tabs}
      {onRemoveFilter && onClearFilters && <AppliedFilters items={filters} onRemove={onRemoveFilter} onClearAll={onClearFilters} />}
      <div className="rounded-md bg-card p-2 shadow-card">
        {quickFilters && <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2"><span />{quickFilters}</div>}
        {selectionBar && <div className="mx-1 mb-3">{selectionBar}</div>}
        {error ? (
          <EmptyState title={error.message}>{onRetry && <Button variant="link" onClick={onRetry}>Retry</Button>}</EmptyState>
        ) : (
          <Grid<T> columnsKey={columnsKey} hiddenColumns={hiddenColumns} rows={rows} loading={loading} columns={columns} primaryColumn={primaryColumn} rowActions={rowActions} actionsWidth={actionsWidth} onRowClick={onRowClick} selection={selection}
            empty={<EmptyState title={emptyTitle}>{filters.length > 0 && onClearFilters && <Button variant="link" className="text-xs" onClick={onClearFilters}>Clear filters</Button>}</EmptyState>} />
        )}
        {pagination}
      </div>
      {children}
    </div>
  );
}
