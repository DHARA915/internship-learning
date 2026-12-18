import { httpClient } from '@/services/http/httpClient';
import { toQueryString } from '@/utils/url';
import { endpoints } from '@/services/http/endpoints';
import type { ContractFormValues } from '../schemas/contract.schema';
import { emptyContractForm } from '../schemas/contract.schema';
import type { Contract, ContractDetail, ContractListParams, ContractPage, ContractStatus, ContractSummary, EmployeeContractDefaults } from '../types/contract.types';

const ID_FIELDS = ['employee_id', 'salary_structure_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id'] as const;
const MONEY_FIELDS = ['wage', 'hourly_wage', 'monthly_ctc', 'deduction_for_one_leave_amount'] as const;

/** Form → API payload ('' → null, ids and amounts → numbers). */
export function toContractPayload(value: ContractFormValues) {
  const out: Record<string, unknown> = { ...value };
  for (const key of [...ID_FIELDS, ...MONEY_FIELDS]) out[key] = value[key] === '' ? null : Number(value[key]);
  for (const key of ['contract_end_date', 'note'] as const) out[key] = value[key] || null;
  return out;
}

/** API → form values (null → '', numbers → strings). */
export function toContractFormValues(contract: Contract): ContractFormValues {
  const base = emptyContractForm();
  const out = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(base) as (keyof ContractFormValues)[]) {
    const value = contract[key as keyof Contract];
    out[key] = typeof base[key] === 'boolean' ? Boolean(value) : value === null || value === undefined ? '' : String(value);
  }
  return out as ContractFormValues;
}

export const contractService = {
  async list(params: ContractListParams): Promise<ContractPage> {
    const { data } = await httpClient.get<ContractPage>(endpoints.contracts.root + toQueryString({ ...params }));
    return data;
  },
  /** Every id matching the filters ("Select (N)"). */
  async ids(params: Partial<ContractListParams>): Promise<number[]> {
    const { data } = await httpClient.get<{ ids: number[] }>(endpoints.contracts.ids + toQueryString({ ...params, page: undefined, per_page: undefined }));
    return data.ids;
  },
  /** Downloads contracts.csv (the selected ids, or everything matching the filters). */
  exportCsv(params: Partial<ContractListParams>, ids?: number[]) {
    const queryString = toQueryString({ ...params, page: undefined, per_page: undefined, ids: ids?.length ? ids.join(',') : undefined });
    window.location.href = `${httpClient.defaults.baseURL}${endpoints.contracts.export}${queryString}`;
  },
  async setStatus(id: number, status: ContractStatus): Promise<Contract> {
    const { data } = await httpClient.patch<Contract>(endpoints.contracts.status(id), { contract_status: status });
    return data;
  },
  async remove(ids: number[]): Promise<number> {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(endpoints.contracts.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(endpoints.contracts.bulkDelete, { ids });
    return data.deleted;
  },
  async get(id: number): Promise<ContractDetail> {
    const { data } = await httpClient.get<ContractDetail>(endpoints.contracts.byId(id));
    return data;
  },
  async current(employeeId: number): Promise<ContractSummary | null> {
    const { data } = await httpClient.get<{ contract: ContractSummary | null }>(`${endpoints.contracts.current}?employee_id=${employeeId}`);
    return data.contract;
  },
  async employeeDefaults(employeeId: number): Promise<EmployeeContractDefaults> {
    const { data } = await httpClient.get<{ defaults: EmployeeContractDefaults }>(`${endpoints.contracts.employeeDefaults}?employee_id=${employeeId}`);
    return data.defaults;
  },
  async create(values: ContractFormValues): Promise<Contract> {
    const { data } = await httpClient.post<Contract>(endpoints.contracts.root, toContractPayload(values));
    return data;
  },
  async update(id: number, values: ContractFormValues): Promise<Contract> {
    const { data } = await httpClient.put<Contract>(endpoints.contracts.byId(id), toContractPayload(values));
    return data;
  },
  async uploadDocument(id: number, file: File): Promise<string> {
    const body = new FormData();
    body.append('document', file);
    const { data } = await httpClient.post<{ contract_document: string }>(endpoints.contracts.document(id), body, { headers: { 'Content-Type': 'multipart/form-data' } });
    return data.contract_document;
  },
  async removeDocument(id: number): Promise<void> {
    await httpClient.delete(endpoints.contracts.document(id));
  },
};
