import type { DataTableColumn } from '@/components/common/DataTable';
import type { ComboboxOption } from '@/components/ui/combobox';
import { Combobox } from '@/components/ui/combobox';
import type { ContractListItem, ContractStatus } from '../types/contract.types';
import { CONTRACT_STATUS_OPTIONS, WAGE_TYPE_OPTIONS } from './contract.options';
import { formatWage } from './contract.status';

const label = (list: readonly ComboboxOption[], v: string | null) => list.find((comboboxOption) => comboboxOption.value === v)?.label ?? v;
const employee = (r: ContractListItem) => `${r.employee_name}${r.employee_badge_id ? ` (${r.employee_badge_id})` : ''}`;

export const CONTRACT_PRIMARY_COLUMN: DataTableColumn<ContractListItem> = {
  key: 'contract_name', header: 'Contract', sortKey: 'contract_name', width: 240,
};

/** Columns after "Contract"; Status is an inline dropdown (changes the contract straight away). */
/** `onStatus` makes the Status cell an inline picker; without it (no edit permission) it is plain text. */
export function contractColumns(onStatus?: (row: ContractListItem, status: ContractStatus) => void): DataTableColumn<ContractListItem>[] {
  return [
    { key: 'employee', header: 'Employee', sortKey: 'employee', width: 150, text: employee },
    { key: 'contract_start_date', header: 'Start Date', sortKey: 'contract_start_date', width: 110 },
    { key: 'contract_end_date', header: 'End Date', sortKey: 'contract_end_date', width: 110 },
    { key: 'wage_type', header: 'Wage Type', width: 100, text: (r) => label(WAGE_TYPE_OPTIONS, r.wage_type) },
    { key: 'wage', header: 'Contract wage', sortKey: 'wage', width: 130, text: (r) => formatWage(r.wage) },
    { key: 'filing_status', header: 'Filing Status', width: 120 },
    { key: 'salary_structure', header: 'Salary Structure', width: 130 },
    {
      key: 'contract_status', header: 'Status', sortKey: 'contract_status', width: 120, text: (r) => label(CONTRACT_STATUS_OPTIONS, r.contract_status),
      cell: onStatus && ((r) => (
        <span className="block" onClick={(e) => e.stopPropagation()}>
          <Combobox look="compact" clearable={false} aria-label={`Status of ${r.contract_name}`} value={r.contract_status}
            options={[...CONTRACT_STATUS_OPTIONS]} onChange={(v) => v && v !== r.contract_status && onStatus(r, v as ContractStatus)} />
        </span>
      )),
    },
  ];
}
