import type { RequestRowHandlers } from './RequestRowActions';
import type { VariantProps } from 'class-variance-authority';
import type { badgeVariants } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { CommentCell, StatusCell } from './requestCells';

/** A request status as shown in the Status column and details: label, shared Badge tone (plus extra classes) and a hint. */
export interface StatusBadgeInfo { label: string; tone: NonNullable<VariantProps<typeof badgeVariants>['tone']>; className?: string; hint: string }

/** Requested Till of a permanent request. */
export const tillText = (r: { is_permanent: boolean; requested_till: string | null }) => (r.is_permanent ? 'Permanent' : r.requested_till);

/** "Created by … · Approved by … · Expired automatically". */
export const historyText = (r: { created_by_name: string | null; decided_by_name: string | null; expired: boolean }, decidedLabel: string) => [
  r.created_by_name && `Created by ${r.created_by_name}`,
  r.decided_by_name && `${decidedLabel} by ${r.decided_by_name}`,
  r.expired && 'Expired automatically',
].filter(Boolean).join(' · ') || null;

/** Status column: the badge in the table, its label in exports / grouping. */
export const statusColumn = <Row,>(of: (r: Row) => StatusBadgeInfo): DataTableColumn<Row> => ({
  key: 'status', header: 'Status', width: 120, text: (r) => of(r).label, cell: (r) => <StatusCell status={of(r)} />,
});

/** Comment column: the latest comment (or "Add comment"), opening the comments drawer. */
export const commentColumn = <Row extends { latest_comment: string | null; can: { comment: boolean } }>(open: (r: Row) => void): DataTableColumn<Row> => ({
  key: 'comment', header: 'Comment', width: 180, text: (r) => r.latest_comment, cell: (r) => <CommentCell comment={r.latest_comment} closed={!r.can.comment} onOpen={() => open(r)} />,
});

/** Width of the Actions column for the row buttons the handlers allow (plus `extra` buttons). */
export const requestActionsWidth = (h: RequestRowHandlers<never>, extra = 0) =>
  32 * (extra + (h.onApprove ? 1 : 0) + (h.onReject ? 1 : 0) + (h.onDuplicate ? 1 : 0) + (h.onEdit ? 1 : 0) + (h.onDelete ? 1 : 0)) + 80;
