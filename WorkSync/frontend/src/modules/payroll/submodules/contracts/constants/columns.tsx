import type { DataTableColumn } from '@/components/common/DataTable';
import type { ComboboxOption } from '@/components/ui/combobox';
import { FormField } from '@/components/common/form-field';
import type { ContractListItem, ContractStatus } from '../types/contract.types';
import { CONTRACT_STATUS_OPTIONS, WAGE_TYPE_OPTIONS } from './contract.options';
import { formatWage, isEnded, statusChoices } from './contract.status';

const label = (list: readonly ComboboxOption[], value: string | null) => list.find((comboboxOption) => comboboxOption.value === value)?.label ?? value;
const employee = (contractListItem: ContractListItem) => `${contractListItem.employee_name}${contractListItem.employee_badge_id ? ` (${contractListItem.employee_badge_id})` : ''}`;

export const CONTRACT_PRIMARY_COLUMN: DataTableColumn<ContractListItem> = {
  key: 'contract_name', header: 'Contract', sortKey: 'contract_name', width: 240,
};

/** Columns after "Contract"; Status is an inline dropdown that asks before it changes the contract, and is locked once the contract has ended. */
/** `onStatus` makes the Status cell an inline picker; without it (no edit permission) it is plain text. */
export function contractColumns(onStatus?: (row: ContractListItem, status: ContractStatus) => void): DataTableColumn<ContractListItem>[] {
  return [
    { key: 'employee', header: 'Employee', sortKey: 'employee', width: 150, text: employee },
    { key: 'contract_start_date', header: 'Start Date', sortKey: 'contract_start_date', width: 110 },
    { key: 'contract_end_date', header: 'End Date', sortKey: 'contract_end_date', width: 110 },
    { key: 'wage_type', header: 'Wage Type', width: 100, text: (contractListItem) => label(WAGE_TYPE_OPTIONS, contractListItem.wage_type) },
    { key: 'annual_basic', header: 'Annual Basic', width: 130, text: (contractListItem) => (contractListItem.annual_basic === null ? '-' : formatWage(contractListItem.annual_basic)) },
    { key: 'wage', header: 'Monthly basic / hourly wage', sortKey: 'wage', width: 130, text: (contractListItem) => formatWage(contractListItem.wage) },
    { key: 'salary_structure', header: 'Salary Structure', width: 130 },
    {
      key: 'contract_status', header: 'Status', sortKey: 'contract_status', width: 120, text: (contractListItem) => label(CONTRACT_STATUS_OPTIONS, contractListItem.contract_status),
      cell: onStatus && ((contractListItem) => (
        <span className="block" onClick={(event) => event.stopPropagation()}>
          <FormField type="select" compact name="contract-status" aria-label={`Status of ${contractListItem.contract_name}`} value={contractListItem.contract_status}
            options={CONTRACT_STATUS_OPTIONS.filter((option) => statusChoices(contractListItem.contract_status).includes(option.value))} disabled={isEnded(contractListItem.contract_status)} onChange={(value) => value && value !== contractListItem.contract_status && onStatus(contractListItem, value as ContractStatus)} />
        </span>
      )),
    },
  ];
}
