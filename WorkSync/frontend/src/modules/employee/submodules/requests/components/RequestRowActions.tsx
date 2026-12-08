import { Check, CircleX, Copy, SquarePen, Trash2 } from 'lucide-react';
import { RowActionButton } from '@/components/common/DataTable';

type Can = { approve: boolean; reject: boolean; edit: boolean; delete: boolean };
/** The handlers the user's role allows in this list (a missing one hides its button). */
export interface RequestRowHandlers<Row> {
  onApprove?: (row: Row) => void;
  onReject?: (row: Row) => void;
  onDuplicate?: (row: Row) => void;
  onEdit?: (row: Row) => void;
  onDelete?: (row: Row) => void;
}

/** Approve / Reject / Duplicate / Edit / Delete for one row; what this row allows comes from the server (`row.can`). */
export function RequestRowActions<Row extends { status: string; can: Can }>({ row, handlers, undoTitle }: { row: Row; handlers: RequestRowHandlers<Row>; undoTitle: string }) {
  const requestRowHandlers = handlers;
  return (
    <>
      {requestRowHandlers.onApprove && <RowActionButton tone="success" label="Approve" disabled={!row.can.approve} className="disabled:opacity-50" onClick={() => requestRowHandlers.onApprove!(row)}><Check /></RowActionButton>}
      {requestRowHandlers.onReject && <RowActionButton tone="danger" label="Reject" disabled={!row.can.reject} title={row.can.reject && row.status === 'approved' ? undoTitle : 'Reject'} className="disabled:opacity-50" onClick={() => requestRowHandlers.onReject!(row)}><CircleX /></RowActionButton>}
      {requestRowHandlers.onDuplicate && <RowActionButton label="Duplicate" onClick={() => requestRowHandlers.onDuplicate!(row)}><Copy /></RowActionButton>}
      {requestRowHandlers.onEdit && <RowActionButton label="Edit" disabled={!row.can.edit} className="disabled:opacity-40" onClick={() => requestRowHandlers.onEdit!(row)}><SquarePen /></RowActionButton>}
      {requestRowHandlers.onDelete && <RowActionButton label="Delete" disabled={!row.can.delete} className="disabled:opacity-40" onClick={() => requestRowHandlers.onDelete!(row)}><Trash2 /></RowActionButton>}
    </>
  );
}
