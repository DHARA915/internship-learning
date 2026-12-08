import { Fragment, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { DataTableColumn, SortOrder } from './types';

const th = 'sticky top-0 z-[2] h-[42px] rounded-sm border border-line-cell bg-surface-cell px-1.5 text-left text-base font-medium whitespace-nowrap text-foreground';
const td = 'h-10 max-w-[260px] truncate rounded-sm border border-line-cell bg-surface-cell px-1.5 text-base text-text-soft group-hover:border-primary-line';

interface DataTableProps<T extends { id: number | string }> {
  rows: T[];
  /** First column, pinned to the left (e.g. "Employee" with avatar). */
  primaryColumn?: DataTableColumn<T>;
  columns: DataTableColumn<T>[];
  sort?: { key: string; order: SortOrder };
  onSort?: (sortKey: string) => void;
  /** Row checkboxes (pinned left). */
  selection?: { selected: Set<T['id']>; onToggle: (id: T['id']) => void; onTogglePage: () => void; label?: (row: T) => string };
  onRowClick?: (row: T) => void;
  /** Colour class for the row's left edge, e.g. status (Horilla contracts: green active, red expired …). */
  rowAccent?: (row: T) => string | undefined;
  /** Buttons for the pinned-right Actions column. */
  rowActions?: (row: T) => ReactNode;
  actionsWidth?: number;
  /** Extra content in the Actions header (e.g. <ColumnChooser/>). */
  actionsHeader?: ReactNode;
  loading?: boolean;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
  maxHeight?: string;
  /** Rows under collapsible group headers with a count (Horilla "Shift Schedule"), in the order groups first appear. Only the first group starts open. */
  groupBy?: (row: T) => { key: string; label: string };
  /** Open every group (e.g. while searching). */
  expandAll?: boolean;
}

function SortHead({ label, state }: { label: string; state: SortOrder | null }) {
  const Icon = state === 'asc' ? ArrowUp : state === 'desc' ? ArrowDown : ArrowUpDown;
  return <span className="flex items-center gap-1.5 py-1.5"><Icon className="size-[15px] text-primary" />{label}</span>;
}

/**
 * Horilla data grid used by every list page: separated bordered cells, sortable headers,
 * pinned checkbox / primary / Actions columns, loading skeleton.
 */
export function DataTable<T extends { id: number | string }>(p: DataTableProps<T>) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean> | null>(null);
  if (p.loading && !p.rows.length) {
    return <div className="space-y-1 p-1" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-10 animate-pulse rounded-sm bg-muted" />)}</div>;
  }
  if (!p.rows.length && p.empty) return <>{p.empty}</>;

  const sel = p.selection;
  const allOnPage = !!sel && p.rows.length > 0 && p.rows.every((row) => sel.selected.has(row.id));
  const someOnPage = !!sel && !allOnPage && p.rows.some((row) => sel.selected.has(row.id));
  const primaryLeft = sel ? 'left-9' : 'left-0';
  const actionsWidth = p.actionsWidth ?? 120;

  const header = (c: DataTableColumn<T>, extra = '') => {
    const state = c.sortKey && p.sort?.key === c.sortKey ? p.sort.order : null;
    return (
      <th key={c.key} className={cn(th, c.sortKey && p.onSort && 'cursor-pointer', extra)} style={{ minWidth: c.width }}
        onClick={() => c.sortKey && p.onSort?.(c.sortKey)}
        aria-sort={state ? (state === 'asc' ? 'ascending' : 'descending') : undefined}>
        {c.sortKey && p.onSort ? <SortHead label={c.header} state={state} /> : c.header}
      </th>
    );
  };
  const cell = (c: DataTableColumn<T>, row: T, extra = '') => {
    const text = c.text ? c.text(row) : (row as Record<string, unknown>)[c.key];
    const shown = text === null || text === undefined || text === '' ? 'None' : String(text);
    return <td key={c.key} className={cn(td, extra)} style={{ minWidth: c.width }} title={shown}>{c.cell ? c.cell(row) : shown}</td>;
  };

  const renderRow = (row: T) => (
    <tr key={row.id} className={cn('group', p.onRowClick && 'cursor-pointer')} onClick={() => p.onRowClick?.(row)}>
      {sel && (
        <td className={cn(td, 'sticky left-0 z-[1] w-8 min-w-8 px-0 text-center', p.rowAccent && cn('border-l-4', p.rowAccent(row)))} onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" aria-label={`Select ${sel.label?.(row) ?? row.id}`} checked={sel.selected.has(row.id)} onChange={() => sel.onToggle(row.id)} />
        </td>
      )}
      {p.primaryColumn && cell(p.primaryColumn, row, cn('sticky z-[1]', primaryLeft))}
      {p.columns.map((column) => cell(column, row))}
      {p.rowActions && (
        <td className={cn(td, 'sticky right-0 z-[1] max-w-none')} style={{ width: actionsWidth }} onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-center gap-1">{p.rowActions(row)}</div>
        </td>
      )}
    </tr>
  );

  const groupBy = p.groupBy;
  const groups = groupBy ? [...p.rows.reduce((accumulator, row) => {
    const g = groupBy(row);
    accumulator.set(g.key, { label: g.label, rows: [...(accumulator.get(g.key)?.rows ?? []), row] });
    return accumulator;
  }, new Map<string, { label: string; rows: T[] }>())] : [];
  const open = openGroups ?? (groups[0] ? { [groups[0][0]]: true } : {});
  const colCount = (sel ? 1 : 0) + (p.primaryColumn ? 1 : 0) + p.columns.length + (p.rowActions ? 1 : 0);

  return (
    <div className="min-h-[200px] overflow-auto" style={{ maxHeight: p.maxHeight ?? 'calc(100dvh - 300px)' }}>
      <table className="w-full border-separate border-spacing-[2px]">
        <thead>
          <tr>
            {sel && (
              <th className={cn(th, 'left-0 z-[3] w-8 min-w-8 px-0 text-center')}>
                <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={sel.onTogglePage}
                  ref={(el) => { if (el) el.indeterminate = someOnPage; }} />
              </th>
            )}
            {p.primaryColumn && header(p.primaryColumn, cn(primaryLeft, 'z-[3]'))}
            {p.columns.map((column) => header(column))}
            {p.rowActions && (
              <th className={cn(th, 'right-0 z-[3]')} style={{ width: actionsWidth, minWidth: actionsWidth }}>
                <div className="flex items-center justify-between pl-2"><span className="flex-1 text-center">Actions</span>{p.actionsHeader}</div>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {groupBy ? groups.map(([key, group]) => {
            const isOpen = p.expandAll || !!open[key];
            return (
              <Fragment key={key}>
                <tr>
                  <td colSpan={colCount} className="p-0 pt-2">
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpenGroups({ ...open, [key]: !isOpen })}
                      className="flex w-full items-center gap-3 rounded-sm border border-line-cell bg-accent px-3 py-3 text-left text-sm font-semibold hover:bg-accent/70">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{group.rows.length}</span>
                      <span className="min-w-0 flex-1 truncate">{group.label}</span>
                      <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                    </button>
                  </td>
                </tr>
                {isOpen && group.rows.map(renderRow)}
              </Fragment>
            );
          }) : p.rows.map(renderRow)}
        </tbody>
      </table>
    </div>
  );
}
