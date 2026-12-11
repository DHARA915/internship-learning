import { CalendarDays } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import type { DataTableColumn } from '@/components/common/DataTable';
import { employeeLabel } from '@/components/common/EmployeesField';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { STATE_LOOK } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import { formatDate } from '@/utils/date';
import { CONDITION_LABEL, CONDITION_OPTIONS } from '../../request-allocation/constants/requestAllocation.status';
import type { AssetHistoryRow } from '../types/assetHistory.types';

const person = (row: AssetHistoryRow) => employeeLabel({ name: row.employee.name, badge_id: row.employee.badge_id });

export const HISTORY_PRIMARY_COLUMN: DataTableColumn<AssetHistoryRow> = {
  key: 'employee', header: 'Employee', width: 220, text: person,
  cell: (row) => <span className="flex items-center gap-2"><Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} /><span className="truncate">{person(row)}</span></span>,
};

/** Asset, item (serial number), assign date, return date and return status; "None" for what has not happened yet. */
export const HISTORY_COLUMNS: DataTableColumn<AssetHistoryRow>[] = [
  { key: 'asset', header: 'Asset', width: 200, text: (row) => row.asset_name },
  { key: 'serial_no', header: 'Item', width: 140, text: (row) => row.serial_no },
  { key: 'category', header: 'Category', width: 140, text: (row) => row.category_name },
  { key: 'assigned_at', header: 'Assigned Date', width: 140, text: (row) => formatDate(row.assigned_at) },
  { key: 'returned_at', header: 'Return Date', width: 140, text: (row) => (row.returned_at ? formatDate(row.returned_at) : 'None') },
  { key: 'return_condition', header: 'Return Status', width: 150, text: (row) => (row.return_condition ? CONDITION_LABEL[row.return_condition] : 'None') },
];

/** With employee (teal) and Returned (green). */
export const HISTORY_CHIPS: QuickFilter[] = [
  { key: 'status', value: 'with_employee', label: 'With Employee', dot: STATE_LOOK.working.dot, text: STATE_LOOK.working.text },
  { key: 'status', value: 'returned', label: 'Returned', dot: STATE_LOOK.confirmed.dot, text: STATE_LOOK.confirmed.text },
];

export const historyFilterSections = (): FilterSection[] => [{
  title: 'History', icon: <CalendarDays className="size-4" />, defaultOpen: true,
  fields: [
    { key: 'condition', label: 'Return Status', type: 'select', options: CONDITION_OPTIONS },
    { key: 'assigned_from', label: 'Assigned Dates', type: 'dateRange', toKey: 'assigned_to' },
  ],
}];
