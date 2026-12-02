import type { ReactNode } from 'react';

export type SortOrder = 'asc' | 'desc';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  /** Server sort key; omit for unsortable columns. */
  sortKey?: string;
  /** Minimum width in px. */
  width?: number;
  /** Custom cell. Default: String(row[key]) or "None". */
  cell?: (row: T) => ReactNode;
  /** Plain text for the tooltip / default cell. */
  text?: (row: T) => string | null | undefined;
}
