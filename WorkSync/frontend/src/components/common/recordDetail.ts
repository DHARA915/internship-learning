import type { ReactNode } from 'react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { DetailFact } from '@/components/common/RecordDetailDialog';

/** The facts of a row, taken from the columns its table shows (so the window always says what the grid says). */
export function factsFromColumns<T>(columns: (DataTableColumn<T> | undefined)[], row: T): DetailFact[] {
  return columns.filter((column): column is DataTableColumn<T> => !!column).map((column) => ({
    label: column.header,
    value: (column.cell?.(row) ?? column.text?.(row) ?? (row as Record<string, unknown>)[column.key]) as ReactNode,
  }));
}

/** ‹ › for the row being viewed in a list of rows with ids. */
export const detailNav = <T extends { id: number }>(rows: T[], current: T, onNavigate: (id: number) => void) => ({ ids: rows.map((row) => row.id), current: current.id, onNavigate });
