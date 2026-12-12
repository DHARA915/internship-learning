import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { employeeLabel } from '@/components/common/EmployeesField';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import { CONDITION_LABEL, MY_ASSET_STATUS, REQUEST_STATUS, RETURN_STATUS } from './requestAllocation.status';
import type { AssetPerson, AssetRequest, AssetReturn, MyAsset } from '../types/requestAllocation.types';

const personLabel = (person: AssetPerson) => employeeLabel({ name: person.name, badge_id: person.badge_id });
/** Avatar + "Name (Badge ID)" (the pinned first column of the two approver lists). */
const personCell = (person: AssetPerson) => (
  <span className="flex items-center gap-2"><Avatar size="xs" src={person.photo_url} alt={person.name} /><span className="truncate">{personLabel(person)}</span></span>
);

/** The unit given, as one text: "Dell Latitude 5440 · LAP-001". */
const unit = (allocation: { asset_name: string; serial_no: string } | null) => (allocation ? `${allocation.asset_name} · ${allocation.serial_no}` : null);

// ---- My Assets ----
/** What the employee holds or asked for: the asset HR gave, or the category while nothing is given yet. */
export const myAssetName = (row: MyAsset) => row.allocation?.asset_name ?? row.category_name;

export const MY_ASSET_PRIMARY_COLUMN: DataTableColumn<MyAsset> = { key: 'category', header: 'Asset Category', width: 180, text: (row) => row.category_name };

export const MY_ASSET_COLUMNS: DataTableColumn<MyAsset>[] = [
  { key: 'asset', header: 'Asset', width: 190, text: (row) => row.allocation?.asset_name },
  { key: 'serial_no', header: 'Serial Number', width: 140, text: (row) => row.allocation?.serial_no },
  { key: 'status', header: 'Status', width: 120, text: (row) => MY_ASSET_STATUS[row.status].label, cell: (row) => <Badge tone={STATE_TONE[MY_ASSET_STATUS[row.status].state]}>{MY_ASSET_STATUS[row.status].label}</Badge> },
  {
    key: 'return', header: 'Return', width: 130, text: (row) => (row.return ? RETURN_STATUS[row.return.status].label : null),
    cell: (row) => (row.return ? <Badge tone={STATE_TONE[RETURN_STATUS[row.return.status].state]} outlined>{RETURN_STATUS[row.return.status].label}</Badge> : null),
  },
  { key: 'description', header: 'Description', width: 220, text: (row) => row.description },
  { key: 'assigned_at', header: 'Given On', width: 120, text: (row) => (row.allocation ? formatDate(row.allocation.assigned_at) : null) },
  { key: 'decided_by_name', header: 'Decided By', width: 150, text: (row) => row.decided_by_name },
  { key: 'created_at', header: 'Requested On', width: 130, text: (row) => formatDate(row.created_at) },
];

// ---- Asset Requests ----
export const REQUEST_PRIMARY_COLUMN: DataTableColumn<AssetRequest> = { key: 'employee', header: 'Employee', width: 220, text: (row) => personLabel(row.employee), cell: (row) => personCell(row.employee) };

export const REQUEST_COLUMNS: DataTableColumn<AssetRequest>[] = [
  { key: 'category', header: 'Asset Category', width: 170, text: (row) => row.category_name },
  { key: 'description', header: 'Description', width: 240, text: (row) => row.description },
  { key: 'available', header: 'Available Now', width: 120, text: (row) => String(row.available) },
  { key: 'status', header: 'Status', width: 120, text: (row) => REQUEST_STATUS[row.status].label, cell: (row) => <Badge tone={STATE_TONE[REQUEST_STATUS[row.status].state]}>{REQUEST_STATUS[row.status].label}</Badge> },
  { key: 'given', header: 'Given', width: 200, text: (row) => unit(row.allocation) },
  { key: 'decided_by_name', header: 'Decided By', width: 150, text: (row) => row.decided_by_name },
  { key: 'created_at', header: 'Requested On', width: 130, text: (row) => formatDate(row.created_at) },
];

// ---- Return Requests (the request status is a badge; the condition the employee reported is text) ----
export const RETURN_PRIMARY_COLUMN: DataTableColumn<AssetReturn> = { key: 'employee', header: 'Employee', width: 220, text: (row) => personLabel(row.employee), cell: (row) => personCell(row.employee) };

export const RETURN_COLUMNS: DataTableColumn<AssetReturn>[] = [
  { key: 'asset', header: 'Asset', width: 190, text: (row) => row.asset_name },
  { key: 'serial_no', header: 'Serial Number', width: 140, text: (row) => row.serial_no },
  { key: 'request_status', header: 'Request Status', width: 130, text: (row) => RETURN_STATUS[row.status].label, cell: (row) => <Badge tone={STATE_TONE[RETURN_STATUS[row.status].state]}>{RETURN_STATUS[row.status].label}</Badge> },
  { key: 'return_status', header: 'Return Status', width: 140, text: (row) => CONDITION_LABEL[row.return_condition] },
  { key: 'assigned_at', header: 'Given On', width: 120, text: (row) => formatDate(row.assigned_at) },
  { key: 'return_date', header: 'Return Date', width: 120, text: (row) => formatDate(row.return_date) },
  { key: 'decided_by_name', header: 'Decided By', width: 150, text: (row) => row.decided_by_name },
];
