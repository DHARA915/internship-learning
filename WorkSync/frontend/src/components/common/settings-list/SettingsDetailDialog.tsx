import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, SquarePen, Trash2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/** What a list row's "Details" view shows: a heading (badge, title, subtitle) and label : value pairs. */
export interface SettingsDetails<T> {
  badge?: (row: T) => ReactNode;
  title: (row: T) => ReactNode;
  subtitle?: (row: T) => ReactNode;
  fields: (row: T) => [label: string, value: ReactNode][];
}

interface Props<T extends { id: number }> {
  /** The row shown; null closes the dialog. */
  row: T | null;
  /** Rows in the order they are listed, for ‹ › navigation. */
  rows: T[];
  details: SettingsDetails<T>;
  onNavigate: (row: T) => void;
  onClose: () => void;
  /** Omitted when the user may not edit / delete. */
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
}

const empty = (v: ReactNode) => v === null || v === undefined || v === '';

/** Horilla row "Details" modal: ‹ › between rows, a heading, a two-column label : value grid, Edit / Delete. */
export function SettingsDetailDialog<T extends { id: number }>({ row, rows, details, onNavigate, onClose, onEdit, onDelete }: Props<T>) {
  const at = row ? rows.findIndex((currentRow) => currentRow.id === row.id) : -1;
  const nav = (target: T | undefined, text: string, icon: ReactNode) => (
    <button type="button" aria-label={text} disabled={!target} onClick={() => target && onNavigate(target)}
      className="grid size-7 place-items-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40">{icon}</button>
  );

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      {row && (
        <DialogContent title="Details"
          headerActions={<>{nav(rows[at - 1], 'Previous', <ChevronLeft className="size-4" />)}{nav(at >= 0 ? rows[at + 1] : undefined, 'Next', <ChevronRight className="size-4" />)}</>}
          footer={(onEdit || onDelete) && (
            <div className="flex w-full gap-2">
              {onEdit && <Button variant="secondary" className="flex-1" onClick={() => onEdit(row)}><SquarePen className="size-3.5" /> Edit</Button>}
              {onDelete && <Button variant="destructive" className="flex-1" onClick={() => onDelete(row)}><Trash2 className="size-3.5" /> Delete</Button>}
            </div>
          )}>
          <div className="flex items-center gap-3">
            {details.badge?.(row)}
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{details.title(row)}</p>
              {details.subtitle && <p className="truncate text-xs text-muted-foreground">{details.subtitle(row)}</p>}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {details.fields(row).map(([key, value]) => (
              <div key={key} className="flex gap-1.5 border-b border-border py-2 text-xs">
                <dt className="text-muted-foreground">{key} :</dt>
                <dd className="font-medium break-words text-foreground">{empty(value) ? 'None' : value}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      )}
    </Dialog>
  );
}
