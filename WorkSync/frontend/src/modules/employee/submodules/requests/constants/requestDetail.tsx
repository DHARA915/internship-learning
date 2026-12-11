import { Check, CircleX, Copy, MessageSquare, SquarePen, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DetailAction, DetailHeading } from '@/components/common/RecordDetailDialog';
import type { RequestRowHandlers } from '../components/RequestRowActions';
import { personLabel } from '../components/personLabel';

/** What every request row brings to the details window. */
export interface RequestDetailRow {
  id: number;
  employee: { name: string; badge_id: string | null; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null };
  comment_count: number;
  can: { approve: boolean; reject: boolean; edit: boolean; delete: boolean };
}

/**
 * What a request's details window (shift and work type requests) is made of: the employee as its heading, the buttons the row allows
 * (Approve / Reject / Duplicate / Edit / Delete; a missing handler hides its button, the row's `can` disables it) and the Comments link.
 */
export function requestDetailParts<Row extends RequestDetailRow>(row: Row, handlers: RequestRowHandlers<Row>, onComments: (row: Row) => void) {
  const job = [row.employee.department, row.employee.job_position].filter(Boolean).join(' / ');
  const heading: DetailHeading = {
    look: 'person', avatar: { src: row.employee.photo_url, name: row.employee.name, size: 'lg' }, title: personLabel(row.employee), subtitle: job || undefined,
    note: row.employee.is_active ? undefined : <p className="text-xs font-medium text-destructive">Archived — this request can't be approved.</p>,
  };
  const actions: (DetailAction | false)[] = [
    !!handlers.onApprove && { label: 'Approve', icon: <Check className="size-3.5" />, tone: 'success', disabled: !row.can.approve, onClick: () => handlers.onApprove?.(row) },
    !!handlers.onReject && { label: 'Reject', icon: <CircleX className="size-3.5" />, variant: 'destructive', disabled: !row.can.reject, onClick: () => handlers.onReject?.(row) },
    !!handlers.onDuplicate && { label: 'Duplicate', icon: <Copy className="size-3.5" />, variant: 'secondary', onClick: () => handlers.onDuplicate?.(row) },
    !!handlers.onEdit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', disabled: !row.can.edit, onClick: () => handlers.onEdit?.(row) },
    !!handlers.onDelete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', disabled: !row.can.delete, onClick: () => handlers.onDelete?.(row) },
  ];
  const comments = (
    <Button variant="link" className="mt-3 h-auto p-0 text-xs" onClick={() => onComments(row)}>
      <MessageSquare className="size-3.5" /> Comments ({row.comment_count})
    </Button>
  );
  return { heading, actions, comments };
}
