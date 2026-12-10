import type { ReactNode } from 'react';
import { Check, CircleX, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DetailNav } from '@/components/common/DetailNav';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import { KIND_LABEL, statusLook } from '../constants/request.columns';
import type { AttendanceRequest } from '../types/request.types';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';

const APPROVE_LABEL = { attendance: 'Approve Time Change', confirmation: 'Approve & Confirm Day', overtime: 'Approve Overtime' } as const;

interface Props {
  /** The request shown; null closes the window. */
  row: AttendanceRequest | null;
  /** Requests in list order, for ‹ ›. */
  rows: AttendanceRequest[];
  onNavigate: (row: AttendanceRequest) => void;
  onClose: () => void;
  onApprove: (row: AttendanceRequest) => void;
  onReject: (row: AttendanceRequest) => void;
  /** Left out where the window is only for deciding (opened from a day's row). */
  onEdit?: (row: AttendanceRequest) => void;
  onDelete?: (row: AttendanceRequest) => void;
}

/**
 * Details of one attendance request, laid out like the Employee requests details: ‹ › between the list's rows, the employee, the facts,
 * then the buttons. Approve / Reject only appear for someone who may decide this request (the server's `can`); the employee who made it
 * sees Edit / Delete while it is still waiting. Each Approve button says what it approves.
 */
export function AttendanceRequestDetailDialog({ row, rows, onNavigate, onClose, onApprove, onReject, onEdit, onDelete }: Props) {
  if (!row) return null;
  const fields: [string, ReactNode][] = [
    ['Type', KIND_LABEL[row.kind]], ['Day', row.attendance_date], ['Shift', row.shift ?? '-'],
    ['At Work', row.worked_minutes === null ? '-' : formatHoursMinutes(row.worked_minutes)],
    ...(row.kind === 'overtime'
      ? [['Overtime Asked', formatHoursMinutes(row.overtime_minutes)], ['Overtime on the Day', row.day_overtime_minutes === null ? '-' : formatHoursMinutes(row.day_overtime_minutes)]] as [string, ReactNode][]
      : [['Now (In → Out)', `${row.current_in ?? '-'} → ${row.current_out ?? '-'}`], ['Asked (In → Out)', row.kind === 'attendance' ? `${row.check_in_time ?? '-'} → ${row.check_out_time ?? '-'}` : 'Same as now']] as [string, ReactNode][]),
    ...(row.kind === 'confirmation' && row.pending_reasons.length ? [['Why the Day is Pending', <ul key="why" className="list-disc pl-4">{row.pending_reasons.map((reason) => <li key={reason.code}>{reason.label}</li>)}</ul>] as [string, ReactNode]] : []),
    ['Reason', row.description],
    ['Status', <Badge key="status" tone={STATE_TONE[statusLook(row.status, row.kind).state]}>{statusLook(row.status, row.kind).label}</Badge>],
    ...(row.decided_by ? [['Decided by', `${row.decided_by}${row.decision_reason ? `: ${row.decision_reason}` : ''}`] as [string, ReactNode]] : []),
  ];
  const wide = new Set(['Reason', 'Why the Day is Pending', 'Decided by']);
  const buttons = row.can.approve || row.can.reject || (onEdit && row.can.edit) || (onDelete && row.can.delete);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Details" size="md" headerActions={<DetailNav ids={rows.map((item) => item.id)} current={row.id} onNavigate={(id) => { const target = rows.find((item) => item.id === id); if (target) onNavigate(target); }} />}
        footer={buttons ? (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex">
            {row.can.approve && <Button className="flex-1 bg-success hover:bg-success/90" onClick={() => onApprove(row)}><Check className="size-3.5" /> {APPROVE_LABEL[row.kind]}</Button>}
            {row.can.reject && <Button variant="destructive" className="flex-1" onClick={() => onReject(row)}><CircleX className="size-3.5" /> Reject</Button>}
            {onEdit && row.can.edit && <Button variant="secondary" className="flex-1" onClick={() => onEdit(row)}><SquarePen className="size-3.5" /> Edit</Button>}
            {onDelete && row.can.delete && <Button variant="destructive" className="flex-1" onClick={() => onDelete(row)}><Trash2 className="size-3.5" /> Delete</Button>}
          </div>
        ) : undefined}>
        <div className="flex items-center gap-3">
          <Avatar size="lg" src={row.employee.photo_url} alt={row.employee.name} name={row.employee.name} />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-foreground">{row.employee.name}{row.employee.badge_id ? ` (${row.employee.badge_id})` : ''}</p>
            <p className="truncate text-xs text-text-soft">{KIND_LABEL[row.kind]} request · {row.attendance_date}</p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
          {fields.map(([key, value]) => (
            <div key={key} className={cn('min-w-0 text-xs', wide.has(key) && 'col-span-2')}>
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="mt-1 font-medium break-words text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
