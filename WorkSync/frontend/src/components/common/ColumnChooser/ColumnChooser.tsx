import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import * as Popover from '@radix-ui/react-popover';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSwappingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { Equal, Lock, Move, Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';

interface ColumnRef { key: string; header: string }

interface Props {
  /** Optional columns in their current display order. */
  columns: ColumnRef[];
  visible: string[];
  onChange: (visible: string[]) => void;
  /** New full order of `columns` after a drag (mouse, touch, or Space + arrows): the two rows swap places. */
  onReorder?: (order: string[]) => void;
  /** Always-shown first column (e.g. Employee): listed with a lock, cannot be hidden or moved. */
  locked?: ColumnRef;
  /** The Actions column of the table: shown or hidden like a column (it is always last, so it is not dragged). Left out, the table has none to choose. */
  actions?: { shown: boolean; onChange: (shown: boolean) => void };
  onReset?: () => void;
  /** Trigger icon + accessible name (default: sliders, "Show or hide columns"). */
  triggerIcon?: ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
  /** What is being chosen, plural & lower case (default "columns" → "Search columns...", "Drag rows to reorder columns"). */
  noun?: string;
}

const TRIGGER = 'grid size-7 place-items-center rounded-md border border-border bg-surface-icon text-text-icon hover:text-primary data-[state=open]:border-primary-line data-[state=open]:text-primary';
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Every row (Select All, locked, sortable) shares this box so the checkboxes line up in one column.
 * Both the Select All strip and the list reserve the same scrollbar gutter, so a scrolling list doesn't shift its ticks.
 */
/** Horilla sizes: rows 12px (Select All 600, columns 400); title 13px/600; subtitle, count and footer 11px. */
const ROW = 'flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-[12px]';
const GUTTER = 'px-3 [scrollbar-gutter:stable] [scrollbar-width:thin]';
const ICON = 'size-4 shrink-0 text-muted-foreground';

/** Puts `columns` in the saved `order`; keys missing from it keep their configured position at the end. */
export function orderColumns<T extends { key: string }>(columns: T[], order: string[]): T[] {
  if (!order.length) return columns;
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...columns].sort((firstItem, secondItem) => (rank.get(firstItem.key) ?? order.length + columns.indexOf(firstItem)) - (rank.get(secondItem.key) ?? order.length + columns.indexOf(secondItem)));
}

/**
 * Horilla "Columns — Show, hide, or reorder" popover: search, Select All, drag rows to reorder, count shown.
 * Used for table columns and for the employee profile tabs (`noun="tabs"`, ⋮ trigger).
 */
export function ColumnChooser({
  columns, visible, onChange, onReorder, locked, actions, onReset,
  triggerIcon = <SlidersHorizontal className="size-3.5" />, triggerLabel = 'Show or hide columns', triggerClassName = TRIGGER, noun = 'columns',
}: Props) {
  const [query, setQuery] = useState('');
  const sensors = useSensors(
    // 4px before a drag starts, so a plain click still ticks the checkbox.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const keys = columns.map((column) => column.key);
  const shown = useMemo(() => {
    const queryBuilder = query.trim().toLowerCase();
    return queryBuilder ? columns.filter((column) => column.header.toLowerCase().includes(queryBuilder)) : columns;
  }, [columns, query]);
  const lockedShown = locked && (!query.trim() || locked.header.toLowerCase().includes(query.trim().toLowerCase()));

  const total = columns.length + (locked ? 1 : 0) + (actions ? 1 : 0);
  const count = keys.filter((currentKeys) => visible.includes(currentKeys)).length + (locked ? 1 : 0) + (actions?.shown ? 1 : 0);
  const allChecked = shown.length > 0 && shown.every((columnRef) => visible.includes(columnRef.key));
  const someChecked = shown.some((columnRef) => visible.includes(columnRef.key));

  /** Visible keys always follow the display order. */
  const commit = (set: Set<string>) => onChange(keys.filter((currentKeys) => set.has(currentKeys)));
  const toggle = (key: string) => {
    const set = new Set(visible);
    if (set.has(key)) set.delete(key); else set.add(key);
    commit(set);
  };
  const toggleAll = () => {
    const set = new Set(visible);
    shown.forEach((columnRef) => (allChecked ? set.delete(columnRef.key) : set.add(columnRef.key)));
    commit(set);
  };

  /** Dropping a row on another swaps just those two; every other column keeps its place. */
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !onReorder) return;
    const from = keys.indexOf(String(active.id)), toIndex = keys.indexOf(String(over.id));
    const next = [...keys];
    [next[from], next[toIndex]] = [next[toIndex]!, next[from]!];
    onReorder(next);
    onChange(next.filter((key) => visible.includes(key)));
  };
  const sortable = !!onReorder && !query.trim();

  return (
    <Popover.Root onOpenChange={(open) => !open && setQuery('')}>
      <Popover.Trigger aria-label={triggerLabel} title={`Show, hide, or reorder ${noun}`} className={triggerClassName}>
        {triggerIcon}
      </Popover.Trigger>
      <Popover.Portal>
        {/* Always below the trigger (Horilla), never flipped above it where it can run off the top of the screen;
            on a short screen it shrinks to the space left (8px margin) and the list scrolls. */}
        <Popover.Content align="end" sideOffset={6} avoidCollisions={false} aria-label={cap(noun)}
          className="z-[90] flex max-h-[calc(var(--radix-popover-content-available-height)-8px)] w-[280px] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-pop">
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 pt-3.5 pb-3">
            <div>
              <p className="text-[13px] font-semibold text-foreground">Columns</p>
              <p className="text-[11px] text-muted-foreground">Show, hide, or reorder</p>
            </div>
            <Badge size="xs" aria-label={`${count} of ${total} ${noun} shown`}>{count}/{total}</Badge>
          </div>

          <div className="shrink-0 px-3 pt-3 pb-2">
            <div className="flex h-8 items-center gap-2 rounded-full border border-input bg-card px-3 focus-within:border-primary-hover">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input aria-label={`Search ${noun}`} placeholder={`Search ${noun}...`} value={query} onChange={(event) => setQuery(event.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-muted-foreground" />
              {query && (
                <Button variant="ghost" size="iconSm" aria-label="Clear column search" onClick={() => setQuery('')} className="size-auto text-muted-foreground hover:bg-transparent hover:text-primary">
                  <X className="size-3.5" />
                </Button>
              )}
            </div>
          </div>

          <div className={cn(GUTTER, 'shrink-0 overflow-hidden pb-1')}>
            <div className={cn(ROW, 'bg-muted py-2.5 font-semibold')}>
              <span className="flex-1">Select All</span>
              <input type="checkbox" aria-label="Select All" className="shrink-0 cursor-pointer" checked={allChecked} disabled={!shown.length} onChange={toggleAll}
                ref={(input) => { if (input) input.indeterminate = someChecked && !allChecked; }} />
            </div>
          </div>

          <ul aria-label={`${cap(noun)} list`} className={cn(GUTTER, 'relative max-h-[280px] min-h-0 overflow-y-auto py-1')}>
            {lockedShown && locked && (
              <li className={ROW} title="Always shown">
                <Lock aria-hidden className={ICON} />
                <span className="flex-1 truncate">{locked.header}</span>
                <input type="checkbox" className="shrink-0 cursor-default opacity-50" checked disabled aria-label={`${locked.header} (always shown)`} />
              </li>
            )}
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={onDragEnd}>
              <SortableContext items={shown.map((columnRef) => columnRef.key)} strategy={rectSwappingStrategy} disabled={!sortable}>
                {shown.map((columnRef) => (
                  <SortableRow key={columnRef.key} column={columnRef} sortable={sortable} checked={visible.includes(columnRef.key)} onToggle={() => toggle(columnRef.key)} />
                ))}
              </SortableContext>
            </DndContext>
            {actions && (!query.trim() || 'actions'.includes(query.trim().toLowerCase())) && (
              <li className={ROW} title="The last column of the table, with the row buttons">
                <Equal aria-hidden className={cn(ICON, 'opacity-30')} />
                <span className="min-w-0 flex-1 truncate">Actions</span>
                <input type="checkbox" aria-label="Show Actions" className="shrink-0 cursor-pointer" checked={actions.shown} onChange={() => actions.onChange(!actions.shown)} />
              </li>
            )}
            {!shown.length && !lockedShown && !actions && <li className="px-3 py-4 text-center text-[12px] text-muted-foreground">No {noun} found</li>}
          </ul>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Move className="size-3.5" /> Drag rows to reorder {noun}</span>
            {onReset && <Button variant="link" onClick={onReset} className="text-[11px] font-medium">Reset</Button>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface RowProps { column: ColumnRef; sortable: boolean; checked: boolean; onToggle: () => void }

/** One draggable row: the whole row is the handle; only the checkbox toggles (click / Space). */
function SortableRow({ column, sortable, checked, onToggle }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: column.key, disabled: !sortable });
  return (
    <li ref={setNodeRef} {...(sortable ? { ...attributes, ...listeners } : {})} role={undefined} aria-label={column.header}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(ROW, 'relative touch-none outline-none select-none hover:bg-accent focus-visible:border-primary-line',
        sortable && 'cursor-grab active:cursor-grabbing',
        isDragging && 'z-10 border-primary-line bg-accent shadow-pop')}>
      <Equal aria-hidden className={cn(ICON, !sortable && 'opacity-30')} />
      {/* Only the checkbox shows / hides; the rest of the row is the drag handle. */}
      <span className="min-w-0 flex-1 truncate">{column.header}</span>
      <input type="checkbox" aria-label={`Show ${column.header}`} className="shrink-0 cursor-pointer" checked={checked} onChange={onToggle}
        onKeyDown={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} />
    </li>
  );
}
