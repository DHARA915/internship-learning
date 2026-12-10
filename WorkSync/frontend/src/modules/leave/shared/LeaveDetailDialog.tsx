import type { ReactNode } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DetailNav } from '@/components/common/DetailNav';
import type { DataTableColumn } from '@/components/common/DataTable';

interface LeaveDetailDialogProps<T extends { id: number }> {
  /** The rows of the list behind the window, for ‹ ›. */
  rows: T[];
  /** The row being viewed (null = closed). */
  currentId: number | null;
  onNavigate: (id: number) => void;
  onClose: () => void;
  title: (row: T) => string;
  /** The list's own columns: every one becomes a fact, so the window always shows what the grid shows. */
  primaryColumn?: DataTableColumn<T>;
  columns: DataTableColumn<T>[];
  /** More than the columns have (description, who it applies to ...). */
  extra?: (row: T) => ReactNode;
  /** Edit / Delete buttons, only the ones the viewer may use. */
  footer?: (row: T) => ReactNode;
}

const Fact = ({ label, value }: { label: string; value: ReactNode }) => (
  <div><dt className="text-xs text-text-soft">{label}</dt><dd className="mt-0.5 text-sm font-medium">{value}</dd></div>
);

/**
 * The details window every leave configuration page opens when a row is clicked (same look as the Attendance and Employee details:
 * title with ‹ › to move through the list, facts in a grid, actions in the footer). It reads the row from the list, so it needs no request of its own.
 */
export function LeaveDetailDialog<T extends { id: number }>({ rows, currentId, onNavigate, onClose, title, primaryColumn, columns, extra, footer }: LeaveDetailDialogProps<T>) {
  const row = rows.find((candidate) => candidate.id === currentId);
  if (currentId === null || !row) return null;
  const facts = [...(primaryColumn ? [primaryColumn] : []), ...columns].map((column) => ({ column, value: column.cell?.(row) ?? column.text?.(row) ?? (row as Record<string, unknown>)[column.key] }));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" title={title(row)} footer={footer?.(row)} headerActions={<DetailNav ids={rows.map((candidate) => candidate.id)} current={currentId} onNavigate={onNavigate} />}>
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {facts.map(({ column, value }) => <Fact key={column.key} label={column.header} value={value === null || value === undefined || value === '' ? '-' : (value as ReactNode)} />)}
          </dl>
          {extra?.(row)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
