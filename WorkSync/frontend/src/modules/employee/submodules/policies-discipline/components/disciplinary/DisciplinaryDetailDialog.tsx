import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Copy, SquarePen, Trash2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { DisciplinaryAction } from '../../types/disciplinary.types';

interface Props {
  /** The action shown; null closes the dialog. */
  row: DisciplinaryAction | null;
  /** Actions in list order, for ‹ ›. */
  rows: DisciplinaryAction[];
  fields: (row: DisciplinaryAction) => [label: string, value: ReactNode][];
  onNavigate: (row: DisciplinaryAction) => void;
  onClose: () => void;
  /** Omitted when the user may not duplicate / edit / delete this action. */
  onDuplicate?: (row: DisciplinaryAction) => void;
  onEdit?: (row: DisciplinaryAction) => void;
  onDelete?: (row: DisciplinaryAction) => void;
}

/** Horilla disciplinary action "Details": ‹ › between rows, the action name, label : value pairs, Duplicate / Edit / Delete. */
export function DisciplinaryDetailDialog({ row, rows, fields, onNavigate, onClose, onDuplicate, onEdit, onDelete }: Props) {
  const at = row ? rows.findIndex((currentRow) => currentRow.id === row.id) : -1;
  const nav = (target: DisciplinaryAction | undefined, text: string, icon: ReactNode) => (
    <button type="button" aria-label={text} disabled={!target} onClick={() => target && onNavigate(target)}
      className="grid size-7 place-items-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40">{icon}</button>
  );

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      {row && (
        <DialogContent title="Details" size="lg"
          headerActions={<>{nav(rows[at - 1], 'Previous', <ChevronLeft className="size-4" />)}{nav(at >= 0 ? rows[at + 1] : undefined, 'Next', <ChevronRight className="size-4" />)}</>}
          footer={(onDuplicate || onEdit || onDelete) && (
            <div className="flex w-full gap-2">
              {onDuplicate && <Button variant="secondary" className="flex-1" onClick={() => onDuplicate(row)}><Copy className="size-3.5" /> Duplicate</Button>}
              {onEdit && <Button variant="secondary" className="flex-1" onClick={() => onEdit(row)}><SquarePen className="size-3.5" /> Edit</Button>}
              {onDelete && <Button variant="destructive" className="flex-1" onClick={() => onDelete(row)}><Trash2 className="size-3.5" /> Delete</Button>}
            </div>
          )}>
          <p className="font-semibold text-foreground">{row.action_name}</p>
          <dl className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {fields(row).map(([key, value]) => (
              <div key={key} className="flex gap-1.5 border-b border-border py-2 text-xs">
                <dt className="w-[84px] shrink-0 text-muted-foreground">{key}</dt>
                <span aria-hidden className="text-muted-foreground">:</span>
                <dd className="min-w-0 font-medium break-words text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      )}
    </Dialog>
  );
}
