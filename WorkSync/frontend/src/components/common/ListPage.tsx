import type { ComponentProps, ReactNode } from 'react';
import type { QueryKey } from '@tanstack/react-query';
import { ListFilter, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable, rowActionsEmpty, type DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/common/form-field';
import { AppliedFilters, type AppliedFilter } from '@/components/common/FilterDrawer';
import { cn } from '@/lib/cn';
import { PageTitle } from '@/components/common/PageTitle';
import { TOOLBAR_ROW, TOOLBAR_SEARCH } from '@/components/common/toolbarRow';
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
  /** What the search box says before anything is typed. */
  searchPlaceholder?: string;
  /** Filter button with the number of applied filters; the drawer itself is passed as a child. */
  onOpenFilter?: () => void;
  filters?: AppliedFilter[];
  onRemoveFilter?: (key: string) => void;
  onClearFilters?: () => void;
  /** Adds a "Save" button to the applied filters (the list opens on the saved filter next time). */
  onSaveFilter?: () => void;
  /** Controls between Search and Filter (the Employees list / card switch). */
  toolbarStart?: ReactNode;
  /** Extra buttons or menus in the toolbar, between Filter and Create (Export, Actions, Group By ...). */
  toolbar?: ReactNode;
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
  /** Replaces the grid with another view of the same rows (Employees: cards); the toolbar, chips, filters and pagination stay. */
  cards?: ReactNode;
  /** Colour class for a row's left edge (the row's state). */
  rowAccent?: (row: T) => string | undefined;
  /** Adds a drag handle so rows can be put in a new order (e.g. pipeline stages); called with every row's id, in its new order. Not available together with `groupBy`. */
  onReorderRows?: (orderedIds: T['id'][]) => void;
  /** Your own column chooser for the Actions header, for the lists that keep their column choice in the store (Employees, Contracts); the others pass `columnsKey`. */
  actionsHeader?: ReactNode;
  /** Sortable headers: the active sort and what happens when one is clicked. */
  sort?: { key: string; order: 'asc' | 'desc' };
  onSort?: (sortKey: string) => void;
  /** Rows under collapsible group headers (Horilla "Group By"); `expandAll` opens every group. */
  groupBy?: (row: T) => { key: string; label: string; actions?: ReactNode };
  expandAll?: boolean;
  /** A scrolling grid: its height limit (a CSS length). */
  maxHeight?: string;
  emptyTitle: string;
  /** The legend chips above the grid (`QuickFilters`), on the right. */
  quickFilters?: ReactNode;
  /** A switch on the left of the same row (Requests: My / To decide). */
  viewSwitch?: ReactNode;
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
  // The Actions column is hidden on its own while no row has an action; the chooser lists it, so the person can show or hide it themselves.
  const actionsShown = layout.actionsShown ?? !rowActionsEmpty(table.rows, table.rowActions);
  const chooser = table.primaryColumn && (
    <ColumnChooser {...layout.chooser} locked={table.primaryColumn} actions={table.rowActions ? { shown: actionsShown, onChange: layout.setActionsShown } : undefined} />
  );
  // A list with no row actions at all (a view-only person) still gets its column chooser, in the narrow strip the hidden Actions column leaves.
  return <DataTable<T> {...table} columns={layout.columns} rowActions={table.rowActions ?? (chooser ? () => null : undefined)} actionsShown={table.rowActions ? actionsShown : undefined} actionsHeader={chooser || undefined} />;
}

/**
 * The list page shell (Leave, Assets ...): title, search, filter and create buttons, applied filters, the Horilla data grid with its row
 * actions, and the empty / error states. Each page brings its own columns, actions and dialogs.
 */
export function ListPage<T extends { id: number }>({
  title, live, columnsKey, hiddenColumns, embedded = false, searchText, onSearch, searchPlaceholder, onOpenFilter, filters = [], onRemoveFilter, onClearFilters, onSaveFilter, toolbarStart, toolbar, createLabel, onCreate, rows, loading, error, onRetry, columns, primaryColumn, rowActions, actionsWidth, onRowClick, rowAccent, onReorderRows, cards, actionsHeader, sort, onSort, groupBy, expandAll, maxHeight, emptyTitle, summary, tabs, quickFilters, viewSwitch, selection, selectionBar, pagination, children,
}: ListPageProps<T>) {
  useLiveRefresh(live?.topic ?? 'attendance', live?.queryKey ?? [], !!live);
  return (
    <div>
      {!embedded && <PageTitle value={title} />}
      <div className={cn('flex flex-wrap items-center gap-3', embedded ? 'mb-3 justify-end' : 'mb-6 justify-between')}>
        {!embedded && <h1 className="text-lg font-semibold">{title}</h1>}
        <div className={TOOLBAR_ROW}>
          {onSearch && <FormField type="search" name="search" className={TOOLBAR_SEARCH.field} inputClassName={TOOLBAR_SEARCH.input} value={searchText ?? ''} onChange={onSearch} placeholder={searchPlaceholder} />}
          {toolbarStart}
          {onOpenFilter && (
            <Button variant="outline" onClick={onOpenFilter}>
              <ListFilter className="size-4" /> Filter
              {filters.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filters.length}</span>}
            </Button>
          )}
          {toolbar}
          {onCreate && <Button onClick={onCreate}><SquarePlus className="size-4" /> {createLabel ?? 'Create'}</Button>}
        </div>
      </div>
      {summary}
      {tabs}
      {onRemoveFilter && onClearFilters && <AppliedFilters items={filters} onRemove={onRemoveFilter} onClearAll={onClearFilters} onSave={onSaveFilter} />}
      <div className="rounded-md bg-card p-2 shadow-card">
        {(quickFilters || viewSwitch) && <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">{viewSwitch ?? <span className="max-md:hidden" />}{quickFilters}</div>}
        {selectionBar && <div className="mx-1 mb-3">{selectionBar}</div>}
        {error ? (
          <EmptyState title={error.message}>{onRetry && <Button variant="link" onClick={onRetry}>Retry</Button>}</EmptyState>
        ) : cards ?? (
          <Grid<T> columnsKey={columnsKey} hiddenColumns={hiddenColumns} rows={rows} loading={loading} columns={columns} primaryColumn={primaryColumn} rowActions={rowActions} actionsWidth={actionsWidth} onRowClick={onRowClick} rowAccent={rowAccent} onReorderRows={onReorderRows} actionsHeader={actionsHeader} sort={sort} onSort={onSort} groupBy={groupBy} expandAll={expandAll} maxHeight={maxHeight} selection={selection}
            empty={<EmptyState title={emptyTitle}>{filters.length > 0 && onClearFilters && <Button variant="link" className="text-xs" onClick={onClearFilters}>Clear filters</Button>}</EmptyState>} />
        )}
        {pagination}
      </div>
      {children}
    </div>
  );
}
