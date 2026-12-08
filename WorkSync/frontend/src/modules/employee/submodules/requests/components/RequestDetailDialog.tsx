import type { ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, CircleX, Copy, MessageSquare, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { personLabel } from './personLabel';

/** What every request row brings to the details window. */
export interface RequestDetailRow {
  id: number;
  employee: { name: string; badge_id: string | null; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null };
  comment_count: number;
  can: { approve: boolean; reject: boolean; edit: boolean; delete: boolean };
}

interface Props<Row extends RequestDetailRow> {
  /** The request shown; null closes the dialog. */
  row: Row | null;
  /** Requests in list order, for ‹ ›. */
  rows: Row[];
  /** The request's fields, label → value ("Description" spans both columns). */
  fields: (row: Row) => [string, ReactNode][];
  onNavigate: (row: Row) => void;
  onClose: () => void;
  onComments: (row: Row) => void;
  /** Omitted when the user has no such permission; each button is also disabled by the row's `can`. */
  onApprove?: (row: Row) => void;
  onReject?: (row: Row) => void;
  onDuplicate?: (row: Row) => void;
  onEdit?: (row: Row) => void;
  onDelete?: (row: Row) => void;
}

/**
 * Horilla request "Details" (shift and work type requests): ‹ › between rows, the employee (badge, department / job
 * position), the request's fields, Comments, then Approve / Reject / Duplicate / Edit / Delete as the row allows.
 */
export function RequestDetailDialog<Row extends RequestDetailRow>({ row, rows, fields, onNavigate, onClose, onComments, onApprove, onReject, onDuplicate, onEdit, onDelete }: Props<Row>) {
  const at = row ? rows.findIndex((currentRow) => currentRow.id === row.id) : -1;
  const nav = (target: Row | undefined, text: string, icon: ReactNode) => (
    <button type="button" aria-label={text} disabled={!target} onClick={() => target && onNavigate(target)}
      className="grid size-7 place-items-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40">{icon}</button>
  );
  const job = row && [row.employee.department, row.employee.job_position].filter(Boolean).join(' / ');

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      {row && (
        <DialogContent title="Details" size="md"
          headerActions={<>{nav(rows[at - 1], 'Previous', <ChevronLeft className="size-4" />)}{nav(at >= 0 ? rows[at + 1] : undefined, 'Next', <ChevronRight className="size-4" />)}</>}
          footer={(
            <div className="grid w-full grid-cols-2 gap-2 sm:flex">
              {onApprove && <Button className="flex-1 bg-success hover:bg-success/90" disabled={!row.can.approve} onClick={() => onApprove(row)}><Check className="size-3.5" /> Approve</Button>}
              {onReject && <Button variant="destructive" className="flex-1" disabled={!row.can.reject} onClick={() => onReject(row)}><CircleX className="size-3.5" /> Reject</Button>}
              {onDuplicate && <Button variant="secondary" className="flex-1" onClick={() => onDuplicate(row)}><Copy className="size-3.5" /> Duplicate</Button>}
              {onEdit && <Button variant="secondary" className="flex-1" disabled={!row.can.edit} onClick={() => onEdit(row)}><SquarePen className="size-3.5" /> Edit</Button>}
              {onDelete && <Button variant="destructive" className="flex-1" disabled={!row.can.delete} onClick={() => onDelete(row)}><Trash2 className="size-3.5" /> Delete</Button>}
            </div>
          )}>
          <div className="flex items-center gap-3">
            <Avatar size="lg" src={row.employee.photo_url} alt={row.employee.name} name={row.employee.name} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">{personLabel(row.employee)}</p>
              {job && <p className="truncate text-xs text-text-soft">{job}</p>}
              {!row.employee.is_active && <p className="text-xs font-medium text-destructive">Archived — this request can't be approved.</p>}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            {fields(row).map(([key, value]) => (
              <div key={key} className={cn('min-w-0 text-xs', key === 'Description' && 'col-span-2')}>
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="mt-1 font-medium break-words text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <Button variant="link" className="mt-3 h-auto p-0 text-xs" onClick={() => onComments(row)}>
            <MessageSquare className="size-3.5" /> Comments ({row.comment_count})
          </Button>
        </DialogContent>
      )}
    </Dialog>
  );
}
