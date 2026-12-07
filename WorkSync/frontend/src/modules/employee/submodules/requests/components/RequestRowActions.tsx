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
  const h = handlers;
  return (
    <>
      {h.onApprove && <RowActionButton tone="success" label="Approve" disabled={!row.can.approve} className="disabled:opacity-50" onClick={() => h.onApprove!(row)}><Check /></RowActionButton>}
      {h.onReject && <RowActionButton tone="danger" label="Reject" disabled={!row.can.reject} title={row.can.reject && row.status === 'approved' ? undoTitle : 'Reject'} className="disabled:opacity-50" onClick={() => h.onReject!(row)}><CircleX /></RowActionButton>}
      {h.onDuplicate && <RowActionButton label="Duplicate" onClick={() => h.onDuplicate!(row)}><Copy /></RowActionButton>}
      {h.onEdit && <RowActionButton label="Edit" disabled={!row.can.edit} className="disabled:opacity-40" onClick={() => h.onEdit!(row)}><SquarePen /></RowActionButton>}
      {h.onDelete && <RowActionButton label="Delete" disabled={!row.can.delete} className="disabled:opacity-40" onClick={() => h.onDelete!(row)}><Trash2 /></RowActionButton>}
    </>
  );
}
