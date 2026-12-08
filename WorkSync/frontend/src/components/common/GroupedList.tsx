import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

export interface ListGroup { key: string; label: string }

interface GroupedListProps<T extends { id: number | string }> {
  items: T[];
  /** Which group an item belongs to. Groups are sorted by label. */
  groupBy: (item: T) => ListGroup;
  /** Text of an item (also used for its initials). */
  itemLabel: (item: T) => string;
  /** Header of the item column, e.g. "Job Position". */
  header: string;
  /** Buttons for one item (edit / delete). Omit for a read-only list. */
  actions?: (item: T) => ReactNode;
  /** Open every group (e.g. while searching). Otherwise only the first group starts open. */
  expandAll?: boolean;
}

const initials = (text: string) => text.split(/\s+/).filter(Boolean).slice(0, 2).map((item) => item[0]!.toUpperCase()).join('');

/** Horilla grouped list: one collapsible row per group with a count badge, its items inside (e.g. job positions by department). */
export function GroupedList<T extends { id: number | string }>({ items, groupBy, itemLabel, header, actions, expandAll }: GroupedListProps<T>) {
  const groups = [...items.reduce((accumulator, item) => {
    const listGroup = groupBy(item);
    accumulator.set(listGroup.key, { label: listGroup.label, items: [...(accumulator.get(listGroup.key)?.items ?? []), item] });
    return accumulator;
  }, new Map<string, { label: string; items: T[] }>())].sort((firstItem, secondItem) => firstItem[1].label.localeCompare(secondItem[1].label));
  const [open, setOpen] = useState<Record<string, boolean>>(() => (groups[0] ? { [groups[0][0]]: true } : {}));

  return (
    <div role="table" aria-label={`${header} list`} className="overflow-hidden rounded-md border border-border">
      <div role="row" className="flex items-center justify-between border-b border-border px-4 py-2.5 text-[13px] font-semibold">
        <span role="columnheader">{header}</span>{actions && <span role="columnheader" className="w-20 text-center">Actions</span>}
      </div>
      {groups.map(([key, group]) => {
        const isOpen = expandAll || !!open[key];
        return (
          <div key={key} role="rowgroup" className="border-b border-border last:border-b-0">
            <Button variant="bare" type="button" aria-expanded={isOpen} onClick={() => setOpen((previousOpen) => ({ ...previousOpen, [key]: !isOpen }))}
              className="flex w-full items-center gap-3 bg-accent/60 px-4 py-2.5 text-left text-[13px] font-semibold hover:bg-accent">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{group.items.length}</span>
              <span className="min-w-0 flex-1 truncate">{group.label}</span>
              <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
            </Button>
            {isOpen && group.items.map((item) => (
              <div key={item.id} role="row" className="flex items-center gap-3 border-t border-border px-4 py-2 text-[13px]">
                <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold text-primary">{initials(itemLabel(item))}</span>
                <span role="cell" className="min-w-0 flex-1 truncate">{itemLabel(item)}</span>
                {actions && <span role="cell" className="flex w-20 justify-center gap-1.5">{actions(item)}</span>}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
