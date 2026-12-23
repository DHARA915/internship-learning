import { Fragment, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, GripVertical } from 'lucide-react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSwappingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/cn';
import type { DataTableColumn, SortOrder } from './types';
import { swapIds } from './swapIds';
import { rowActionsEmpty } from './rowActionsEmpty';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';

const headerCellClasses = 'sticky top-0 z-[2] h-[42px] rounded-sm border border-line-cell bg-surface-cell px-1.5 text-left text-base font-medium whitespace-nowrap text-foreground';
const cellClasses = 'h-10 max-w-[260px] truncate rounded-sm border border-line-cell bg-surface-cell px-1.5 text-base text-text-soft group-hover:border-primary-line';

interface DataTableProps<T extends { id: number | string }> {
  rows: T[];
  /** First column, pinned to the left from a tablet up (e.g. "Employee" with avatar). */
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
  /**
   * Whether the Actions column is shown. Left out, it is shown when some row has an action and hidden when none does (an empty strip says nothing). A list with a column
   * chooser passes the person's own choice, so they can show or hide it from the chooser.
   */
  actionsShown?: boolean;
  /** Extra content in the Actions header (e.g. <ColumnChooser/>). */
  actionsHeader?: ReactNode;
  loading?: boolean;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
  maxHeight?: string;
  /** Rows under collapsible group headers with a count (Horilla "Shift Schedule"), in the order groups first appear. Only the first group starts open. */
  groupBy?: (row: T) => { key: string; label: string; /** Buttons at the right of the group header (e.g. edit / delete the group). */ actions?: ReactNode };
  /** Open every group (e.g. while searching). */
  expandAll?: boolean;
  /** Adds a drag handle (pinned left) so rows can be dragged into a new order; called with every row's id, in its new order. Not available together with `groupBy`. */
  onReorderRows?: (orderedIds: T['id'][]) => void;
}

function SortHead({ label, state }: { label: string; state: SortOrder | null }) {
  const Icon = state === 'asc' ? ArrowUp : state === 'desc' ? ArrowDown : ArrowUpDown;
  return <span className="flex items-center gap-1.5 py-1.5"><Icon className="size-[15px] text-primary" />{label}</span>;
}

/**
 * Horilla data grid used by every list page: separated bordered cells, sortable headers,
 * pinned checkbox / primary / Actions columns (tablet and desktop), loading skeleton.
 */
export function DataTable<T extends { id: number | string }>(dataTableProps: DataTableProps<T>) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean> | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (dataTableProps.loading && !dataTableProps.rows.length) {
    return <div className="space-y-1 p-1" aria-busy="true">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-10 animate-pulse rounded-sm bg-muted" />)}</div>;
  }
  if (!dataTableProps.rows.length && dataTableProps.empty) return <>{dataTableProps.empty}</>;

  const sel = dataTableProps.selection;
  const allOnPage = !!sel && dataTableProps.rows.length > 0 && dataTableProps.rows.every((row) => sel.selected.has(row.id));
  const someOnPage = !!sel && !allOnPage && dataTableProps.rows.some((row) => sel.selected.has(row.id));
  // Checkbox, first and Actions columns are pinned to the sides from a tablet up (`md`). A phone is too narrow for that (they would cover every other column), so there the whole row scrolls sideways; only the header row stays, on top.
  const primaryLeft = sel ? 'md:left-9' : 'md:left-0';
  const actionsWidth = dataTableProps.actionsWidth ?? 120;
  const showActions = !!dataTableProps.rowActions && (dataTableProps.actionsShown ?? !rowActionsEmpty(dataTableProps.rows, dataTableProps.rowActions));
  // Hidden, the column leaves only a narrow strip holding the column chooser, so the person can bring it back.
  const actionsGutter = !!dataTableProps.rowActions && !showActions && !!dataTableProps.actionsHeader;

  const header = (dataTableColumn: DataTableColumn<T>, extra = '') => {
    const state = dataTableColumn.sortKey && dataTableProps.sort?.key === dataTableColumn.sortKey ? dataTableProps.sort.order : null;
    return (
      <th key={dataTableColumn.key} className={cn(headerCellClasses, dataTableColumn.sortKey && dataTableProps.onSort && 'cursor-pointer', extra)} style={{ minWidth: dataTableColumn.width }}
        onClick={() => dataTableColumn.sortKey && dataTableProps.onSort?.(dataTableColumn.sortKey)}
        aria-sort={state ? (state === 'asc' ? 'ascending' : 'descending') : undefined}>
        {dataTableColumn.sortKey && dataTableProps.onSort ? <SortHead label={dataTableColumn.header} state={state} /> : dataTableColumn.header}
      </th>
    );
  };
  const cell = (dataTableColumn: DataTableColumn<T>, row: T, extra = '') => {
    const text = dataTableColumn.text ? dataTableColumn.text(row) : (row as Record<string, unknown>)[dataTableColumn.key];
    const shown = text === null || text === undefined || text === '' ? 'None' : String(text);
    return <td key={dataTableColumn.key} className={cn(cellClasses, extra)} style={{ minWidth: dataTableColumn.width }} title={shown}>{dataTableColumn.cell ? dataTableColumn.cell(row) : shown}</td>;
  };

  // The row's state as a coloured left edge: on the checkbox cell when there is one, otherwise on the first cell (so every list shows it).
  const edgeOf = (row: T) => (dataTableProps.rowAccent ? cn('border-l-4', dataTableProps.rowAccent(row)) : undefined);
  const groupBy = dataTableProps.groupBy;
  const reordering = !!dataTableProps.onReorderRows && !groupBy;
  const rowCells = (row: T, handle?: ReactNode) => (
    <>
      {handle}
      {sel && (
        <td className={cn(cellClasses, 'w-8 min-w-8 px-0 text-center md:sticky md:z-[1]', reordering ? 'md:left-9' : 'md:left-0', edgeOf(row))} onClick={(event) => event.stopPropagation()}>
          <FormField type="checkbox" name="select-row" aria-label={`Select ${sel.label?.(row) ?? row.id}`} value={sel.selected.has(row.id)} onChange={() => sel.onToggle(row.id)} />
        </td>
      )}
      {dataTableProps.primaryColumn && cell(dataTableProps.primaryColumn, row, cn('md:sticky md:z-[1]', reordering && !sel ? 'md:left-9' : primaryLeft, !sel && edgeOf(row)))}
      {dataTableProps.columns.map((column, index) => cell(column, row, !sel && !dataTableProps.primaryColumn && index === 0 ? edgeOf(row) : ''))}
      {showActions && dataTableProps.rowActions && (
        <td className={cn(cellClasses, 'max-w-none md:sticky md:right-0 md:z-[1]')} style={{ width: actionsWidth }} onClick={(event) => event.stopPropagation()}>
          <div className="flex items-center justify-start gap-1">{dataTableProps.rowActions(row)}</div>
        </td>
      )}
      {actionsGutter && <td aria-hidden className={cn(cellClasses, 'w-10 min-w-10 max-w-none md:sticky md:right-0 md:z-[1]')} />}
    </>
  );
  const renderRow = (row: T) => (
    <tr key={row.id} className={cn('group', dataTableProps.onRowClick && 'cursor-pointer')} onClick={() => dataTableProps.onRowClick?.(row)}>
      {rowCells(row)}
    </tr>
  );
  const dragHandle = (attributes: ReturnType<typeof useSortable>['attributes'], listeners: ReturnType<typeof useSortable>['listeners']) => (
    <td className={cn(cellClasses, 'w-8 min-w-8 cursor-grab touch-none px-0 text-center active:cursor-grabbing md:sticky md:left-0 md:z-[1]')} {...attributes} {...listeners}
      onClick={(event) => event.stopPropagation()} aria-label="Drag to reorder">
      <GripVertical className="mx-auto size-4 text-muted-foreground" />
    </td>
  );
  const onRowDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !dataTableProps.onReorderRows) return;
    const ids = dataTableProps.rows.map((row) => row.id);
    const from = ids.indexOf(active.id as T['id']);
    const to = ids.indexOf(over.id as T['id']);
    if (from === -1 || to === -1) return;
    dataTableProps.onReorderRows(swapIds(ids, from, to));
  };
  const groups = groupBy ? [...dataTableProps.rows.reduce((accumulator, row) => {
    const group = groupBy(row);
    accumulator.set(group.key, { label: group.label, actions: group.actions, rows: [...(accumulator.get(group.key)?.rows ?? []), row] });
    return accumulator;
  }, new Map<string, { label: string; actions?: ReactNode; rows: T[] }>())] : [];
  const open = openGroups ?? (groups[0] ? { [groups[0][0]]: true } : {});
  const colCount = (sel ? 1 : 0) + (dataTableProps.primaryColumn ? 1 : 0) + dataTableProps.columns.length + (showActions || actionsGutter ? 1 : 0);

  return (
    <div className="min-h-[200px] overflow-auto" style={{ maxHeight: dataTableProps.maxHeight ?? 'calc(100dvh - 300px)' }}>
      <table className="w-full border-separate border-spacing-[2px]">
        <thead>
          <tr>
            {reordering && <th aria-label="Reorder" className={cn(headerCellClasses, 'w-8 min-w-8 px-0 md:left-0 md:z-[3]')} />}
            {sel && (
              <th className={cn(headerCellClasses, 'w-8 min-w-8 px-0 text-center md:z-[3]', reordering ? 'md:left-9' : 'md:left-0')}>
                <FormField type="checkbox" name="select-page" aria-label="Select all on this page" value={allOnPage} indeterminate={someOnPage} onChange={sel.onTogglePage} />
              </th>
            )}
            {dataTableProps.primaryColumn && header(dataTableProps.primaryColumn, cn(reordering && !sel ? 'md:left-9' : primaryLeft, 'md:z-[3]'))}
            {dataTableProps.columns.map((column) => header(column))}
            {showActions && (
              <th className={cn(headerCellClasses, 'md:right-0 md:z-[3]')} style={{ width: actionsWidth, minWidth: actionsWidth }}>
                <div className="flex items-center justify-between"><span className="flex-1 text-left">Actions</span>{dataTableProps.actionsHeader}</div>
              </th>
            )}
            {actionsGutter && <th aria-label="Columns" className={cn(headerCellClasses, 'w-10 min-w-10 px-1 md:right-0 md:z-[3]')}><div className="flex justify-center">{dataTableProps.actionsHeader}</div></th>}
          </tr>
        </thead>
        <tbody>
          {groupBy ? groups.map(([key, group]) => {
            const isOpen = dataTableProps.expandAll || !!open[key];
            return (
              <Fragment key={key}>
                <tr>
                  <td colSpan={colCount} className="p-0 pt-2">
                    <div className="flex items-center gap-2 rounded-sm border border-line-cell bg-accent px-3 hover:bg-accent/70">
                      <Button variant="bare" type="button" aria-expanded={isOpen} onClick={() => setOpenGroups({ ...open, [key]: !isOpen })}
                        className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left text-sm font-semibold">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{group.rows.length}</span>
                        <span className="min-w-0 flex-1 truncate">{group.label}</span>
                        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                      </Button>
                      {group.actions}
                    </div>
                  </td>
                </tr>
                {isOpen && group.rows.map(renderRow)}
              </Fragment>
            );
          }) : reordering ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={onRowDragEnd}>
              <SortableContext items={dataTableProps.rows.map((row) => row.id)} strategy={rectSwappingStrategy}>
                {dataTableProps.rows.map((row) => <DraggableRow key={row.id} id={row.id} onClick={dataTableProps.onRowClick && (() => dataTableProps.onRowClick?.(row))} content={(attributes, listeners) => rowCells(row, dragHandle(attributes, listeners))} />)}
              </SortableContext>
            </DndContext>
          ) : dataTableProps.rows.map(renderRow)}
        </tbody>
      </table>
    </div>
  );
}

/** One row of a reordering table: its own `useSortable` so it can carry the drag transform while the others stay put. */
function DraggableRow<Id extends number | string>({ id, onClick, content }: { id: Id; onClick?: () => void; content: (attributes: ReturnType<typeof useSortable>['attributes'], listeners: ReturnType<typeof useSortable>['listeners']) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <tr ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn('group', onClick && 'cursor-pointer', isDragging && 'relative z-10 bg-accent')} onClick={onClick}>
      {content(attributes, listeners)}
    </tr>
  );
}
