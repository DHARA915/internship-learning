import type { RequestRowHandlers } from './RequestRowActions';
import type { VariantProps } from 'class-variance-authority';
import type { badgeVariants } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { CommentCell, StatusCell } from './requestCells';

/** A request status as shown in the Status column and details: label, shared Badge tone (plus extra classes) and a hint. */
export interface StatusBadgeInfo { label: string; tone: NonNullable<VariantProps<typeof badgeVariants>['tone']>; className?: string; hint: string }

/** Requested Till of a permanent request. */
export const tillText = (row: { is_permanent: boolean; requested_till: string | null }) => (row.is_permanent ? 'Permanent' : row.requested_till);

/** "Created by … · Approved by … · Expired automatically". */
export const historyText = (row: { created_by_name: string | null; decided_by_name: string | null; expired: boolean }, decidedLabel: string) => [
  row.created_by_name && `Created by ${row.created_by_name}`,
  row.decided_by_name && `${decidedLabel} by ${row.decided_by_name}`,
  row.expired && 'Expired automatically',
].filter(Boolean).join(' · ') || null;

/** Status column: the badge in the table, its label in exports / grouping. */
export const statusColumn = <Row,>(statusOf: (row: Row) => StatusBadgeInfo): DataTableColumn<Row> => ({
  key: 'status', header: 'Status', width: 120, text: (row) => statusOf(row).label, cell: (row) => <StatusCell status={statusOf(row)} />,
});

/** Comment column: the latest comment (or "Add comment"), opening the comments drawer. */
export const commentColumn = <Row extends { latest_comment: string | null; can: { comment: boolean } }>(open: (row: Row) => void): DataTableColumn<Row> => ({
  key: 'comment', header: 'Comment', width: 180, text: (row) => row.latest_comment, cell: (row) => <CommentCell comment={row.latest_comment} closed={!row.can.comment} onOpen={() => open(row)} />,
});

/** Width of the Actions column for the row buttons the handlers allow (plus `extra` buttons). */
export const requestActionsWidth = (requestRowHandlers: RequestRowHandlers<never>, extra = 0) =>
  32 * (extra + (requestRowHandlers.onApprove ? 1 : 0) + (requestRowHandlers.onReject ? 1 : 0) + (requestRowHandlers.onDuplicate ? 1 : 0) + (requestRowHandlers.onEdit ? 1 : 0) + (requestRowHandlers.onDelete ? 1 : 0)) + 80;
