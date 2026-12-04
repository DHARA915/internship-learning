import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { OrgRow } from '../types/organization.types';

interface Props {
  rows: OrgRow[];
  groupBy: (row: OrgRow) => { key: string; label: string };
  /** Edit / delete buttons for a row. */
  actions?: (row: OrgRow) => ReactNode;
  /** Open every group (e.g. while searching). */
  expandAll?: boolean;
  noun: string;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Horilla job position / job role list: one collapsible row per parent, with a count badge, children inside. */
export function OrgGroupedList({ rows, groupBy, actions, expandAll, noun }: Props) {
  const groups = [...rows.reduce((m, r) => {
    const g = groupBy(r);
    m.set(g.key, { label: g.label, rows: [...(m.get(g.key)?.rows ?? []), r] });
    return m;
  }, new Map<string, { label: string; rows: OrgRow[] }>())].sort((a, b) => a[1].label.localeCompare(b[1].label));
  const [open, setOpen] = useState<Record<string, boolean>>(() => (groups[0] ? { [groups[0][0]]: true } : {}));

  return (
    <div role="table" aria-label={`${noun}s by group`} className="overflow-hidden rounded-md border border-border">
      <div role="row" className="flex items-center justify-between border-b border-border px-4 py-2.5 text-[13px] font-semibold">
        <span role="columnheader">{noun}</span>{actions && <span role="columnheader" className="w-20 text-center">Actions</span>}
      </div>
      {groups.map(([key, g]) => {
        const isOpen = expandAll || !!open[key];
        return (
          <div key={key} role="rowgroup" className="border-b border-border last:border-b-0">
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [key]: !isOpen }))}
              className="flex w-full items-center gap-3 bg-accent/60 px-4 py-2.5 text-left text-[13px] font-semibold hover:bg-accent">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{g.rows.length}</span>
              <span className="min-w-0 flex-1 truncate">{g.label}</span>
              <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && g.rows.map((r) => (
              <div key={r.id} role="row" className="flex items-center gap-3 border-t border-border px-4 py-2 text-[13px]">
                <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold text-primary">{initials(r.name)}</span>
                <span role="cell" className="min-w-0 flex-1 truncate">{r.name}</span>
                {actions && <span role="cell" className="flex w-20 justify-center gap-1.5">{actions(r)}</span>}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
