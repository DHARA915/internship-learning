import type { DataTableColumn } from '@/components/common/DataTable';
import { StatusToggle } from './StatusToggle';

interface StatusColumnOptions<Row> {
  canEdit: boolean;
  busy?: boolean;
  /** The row's name, for the switch's accessible label. */
  nameOf: (row: Row) => string;
  onChange: (row: Row, active: boolean) => void;
  header?: string;
  width?: number;
}

/** The Status column of a configuration list: the `StatusToggle` in the cell, plain "Active" / "Inactive" as the text (details window, tooltip, export). */
export function statusToggleColumn<Row extends { is_active: boolean }>({ canEdit, busy, nameOf, onChange, header = 'Status', width = 150 }: StatusColumnOptions<Row>): DataTableColumn<Row> {
  return {
    key: 'is_active', header, width, text: (row) => (row.is_active ? 'Active' : 'Inactive'),
    cell: (row) => <StatusToggle active={row.is_active} name={nameOf(row)} canEdit={canEdit} busy={busy} onChange={(active) => onChange(row, active)} />,
  };
}
