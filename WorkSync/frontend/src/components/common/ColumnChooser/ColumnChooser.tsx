import { useMemo, useState, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Lock, Move, Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ColumnRef { key: string; header: string }

interface Props {
  /** Optional columns in their current display order. */
  columns: ColumnRef[];
  visible: string[];
  onChange: (visible: string[]) => void;
  /** New full order of `columns` after a drag (mouse, touch, or Space + arrows). */
  onReorder?: (order: string[]) => void;
  /** Always-shown first column (e.g. Employee): listed with a lock, cannot be hidden or moved. */
  locked?: ColumnRef;
  onReset?: () => void;
  /** Trigger icon + accessible name (default: sliders, "Show or hide columns"). */
  triggerIcon?: ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
  /** What is being chosen, plural & lower case (default "columns" → "Search columns...", "Drag rows to reorder columns"). */
  noun?: string;
}

const TRIGGER = 'grid size-7 place-items-center rounded-md border border-border bg-surface-icon text-text-icon hover:text-primary data-[state=open]:border-primary-line data-[state=open]:text-primary';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Puts `columns` in the saved `order`; keys missing from it keep their configured position at the end. */
export function orderColumns<T extends { key: string }>(columns: T[], order: string[]): T[] {
  if (!order.length) return columns;
  const rank = new Map(order.map((k, i) => [k, i]));
  return [...columns].sort((a, b) => (rank.get(a.key) ?? order.length + columns.indexOf(a)) - (rank.get(b.key) ?? order.length + columns.indexOf(b)));
}

/**
 * Horilla "Columns — Show, hide, or reorder" popover: search, Select All, drag rows to reorder, count shown.
 * Used for table columns and for the employee profile tabs (`noun="tabs"`, ⋮ trigger).
 */
export function ColumnChooser({
  columns, visible, onChange, onReorder, locked, onReset,
  triggerIcon = <SlidersHorizontal className="size-3.5" />, triggerLabel = 'Show or hide columns', triggerClassName = TRIGGER, noun = 'columns',
}: Props) {
  const [query, setQuery] = useState('');
  const sensors = useSensors(
    // 4px before a drag starts, so a plain click still ticks the checkbox.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const keys = columns.map((c) => c.key);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? columns.filter((c) => c.header.toLowerCase().includes(q)) : columns;
  }, [columns, query]);
  const lockedShown = locked && (!query.trim() || locked.header.toLowerCase().includes(query.trim().toLowerCase()));

  const total = columns.length + (locked ? 1 : 0);
  const count = keys.filter((k) => visible.includes(k)).length + (locked ? 1 : 0);
  const allChecked = shown.length > 0 && shown.every((c) => visible.includes(c.key));
  const someChecked = shown.some((c) => visible.includes(c.key));

  /** Visible keys always follow the display order. */
  const commit = (set: Set<string>) => onChange(keys.filter((k) => set.has(k)));
  const toggle = (key: string) => {
    const set = new Set(visible);
    if (set.has(key)) set.delete(key); else set.add(key);
    commit(set);
  };
  const toggleAll = () => {
    const set = new Set(visible);
    shown.forEach((c) => (allChecked ? set.delete(c.key) : set.add(c.key)));
    commit(set);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !onReorder) return;
    const next = arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id)));
    onReorder(next);
    onChange(next.filter((k) => visible.includes(k)));
  };
  const sortable = !!onReorder && !query.trim();

  return (
    <Popover.Root onOpenChange={(o) => !o && setQuery('')}>
      <Popover.Trigger aria-label={triggerLabel} title={`Show, hide, or reorder ${noun}`} className={triggerClassName}>
        {triggerIcon}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} aria-label={cap(noun)}
          className="z-50 flex w-[220px] flex-col rounded-lg border border-border bg-popover text-popover-foreground shadow-pop">
          <div className="flex items-start justify-between gap-2 px-3 pt-3 pb-2">
            <div>
              <p className="text-xs font-semibold text-foreground">Columns</p>
              <p className="text-[10.5px] text-muted-foreground">Show, hide, or reorder</p>
            </div>
            <span aria-label={`${count} of ${total} ${noun} shown`} className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">{count}/{total}</span>
          </div>

          <div className="px-3 pb-2">
            <div className="flex h-7 items-center gap-1.5 rounded-md border border-input bg-card px-2 focus-within:border-primary-hover">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input aria-label={`Search ${noun}`} placeholder={`Search ${noun}...`} value={query} onChange={(e) => setQuery(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground" />
              {query && (
                <button type="button" aria-label="Clear column search" onClick={() => setQuery('')} className="grid place-items-center text-muted-foreground hover:text-primary">
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <label className="mx-3 mb-1 flex cursor-pointer items-center justify-between rounded-md bg-muted px-2 py-1.5 text-xs font-medium">
            Select All
            <input type="checkbox" className="shrink-0" checked={allChecked} disabled={!shown.length} onChange={toggleAll}
              ref={(el) => { if (el) el.indeterminate = someChecked && !allChecked; }} />
          </label>

          <ul aria-label={`${cap(noun)} list`} className="relative max-h-[260px] overflow-y-auto px-3 py-1">
            {lockedShown && locked && (
              <li className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground" title="This column is always shown">
                <Lock className="size-3 shrink-0" />
                <span className="flex-1 truncate">{locked.header}</span>
                <input type="checkbox" className="shrink-0 cursor-not-allowed opacity-60" checked disabled aria-label={`${locked.header} (always shown)`} />
              </li>
            )}
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={onDragEnd}>
              <SortableContext items={shown.map((c) => c.key)} strategy={verticalListSortingStrategy} disabled={!sortable}>
                {shown.map((c) => (
                  <SortableRow key={c.key} column={c} sortable={sortable} checked={visible.includes(c.key)} onToggle={() => toggle(c.key)} />
                ))}
              </SortableContext>
            </DndContext>
            {!shown.length && !lockedShown && <li className="px-2 py-3 text-center text-xs text-muted-foreground">No {noun} found</li>}
          </ul>

          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
            <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground"><Move className="size-3" /> Drag rows to reorder {noun}</span>
            {onReset && <button type="button" onClick={onReset} className="text-[10.5px] font-medium text-primary hover:underline">Reset</button>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface RowProps { column: ColumnRef; sortable: boolean; checked: boolean; onToggle: () => void }

/** One draggable row: the whole row is the handle; the checkbox keeps its own click / Space. */
function SortableRow({ column, sortable, checked, onToggle }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: column.key, disabled: !sortable });
  return (
    <li ref={setNodeRef} {...(sortable ? { ...attributes, ...listeners } : {})} role={undefined} aria-label={column.header}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative flex touch-none items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-xs outline-none select-none hover:bg-accent focus-visible:border-primary-line',
        sortable && 'cursor-grab active:cursor-grabbing',
        isDragging && 'z-10 border-primary-line bg-accent shadow-pop')}>
      <GripVertical aria-hidden className={cn('size-3 shrink-0 text-muted-foreground', !sortable && 'opacity-30')} />
      <label className={cn('flex flex-1 items-center justify-between gap-2', sortable ? 'cursor-grab' : 'cursor-pointer')}>
        <span className="truncate">{column.header}</span>
        <input type="checkbox" className="shrink-0 cursor-pointer" checked={checked} onChange={onToggle}
          onKeyDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} />
      </label>
    </li>
  );
}
