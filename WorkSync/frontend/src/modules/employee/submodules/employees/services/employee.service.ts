import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { EmployeeFormValues } from '../schemas/employee.schema';
import { emptyEmployeeForm } from '../schemas/employee.schema';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { EmployeeDetail, EmployeeFilters, EmployeeListParams, EmployeeLookups, LookupType, EmployeePage, ScopedPeople } from '../types/employee.types';

/** Form strings → API payload ('' → null, ids/numbers → numbers). */
export function toPayload(values: EmployeeFormValues) {
  const clean = (record: Record<string, unknown>) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value === '' ? null : value]));
  const num = (item: string) => (item === '' ? null : Number(item));
  const { tag_ids, ...work } = values.work;
  const workOut = clean(work);
  for (const key of Object.keys(workOut)) if (key.endsWith('_id')) workOut[key] = num(String(work[key as keyof typeof work] ?? ''));
  return {
    personal: { ...clean(values.personal), experience: num(values.personal.experience), children: num(values.personal.children) },
    work: { ...workOut, tag_ids: tag_ids.map(Number) },
    bank: Object.values(values.bank).some(Boolean) ? clean(values.bank) : null,
  };
}

/** API detail → form strings. */
export function toFormValues(employeeDetail: EmployeeDetail): EmployeeFormValues {
  const base = emptyEmployeeForm();
  const str = (item: unknown) => (item === null || item === undefined ? '' : String(item));
  const fill = <T extends Record<string, string>>(target: T, src: Record<string, unknown> | null) =>
    Object.fromEntries(Object.keys(target).map((key) => [key, str(src?.[key])])) as T;
  return {
    personal: fill(base.personal, employeeDetail.employee),
    work: { ...fill(base.work as unknown as Record<string, string>, employeeDetail.work), tag_ids: employeeDetail.tag_ids.map(String) } as EmployeeFormValues['work'],
    bank: fill(base.bank, employeeDetail.bank),
  };
}

export const employeeService = {
  async list(params: EmployeeListParams): Promise<EmployeePage> {
    const { data } = await httpClient.get<EmployeePage>(endpoints.employees.root, { params });
    return data;
  },
  async ids(params: Partial<EmployeeListParams>): Promise<number[]> {
    const { data } = await httpClient.get<{ ids: number[] }>(endpoints.employees.ids, { params });
    return data.ids;
  },
  async get(id: number): Promise<EmployeeDetail> {
    const { data } = await httpClient.get<EmployeeDetail>(endpoints.employees.byId(id));
    return data;
  },
  async create(values: EmployeeFormValues): Promise<EmployeeDetail> {
    const { data } = await httpClient.post<EmployeeDetail>(endpoints.employees.root, toPayload(values));
    return data;
  },
  async update(id: number, values: EmployeeFormValues): Promise<EmployeeDetail> {
    const { data } = await httpClient.put<EmployeeDetail>(endpoints.employees.byId(id), toPayload(values));
    return data;
  },
  async setActive(ids: number[], isActive: boolean) {
    await httpClient.post(endpoints.employees.archive, { ids, is_active: isActive });
  },
  async remove(ids: number[]) {
    if (ids.length === 1) await httpClient.delete(endpoints.employees.byId(ids[0]!));
    else await httpClient.post(endpoints.employees.bulkDelete, { ids });
  },
  /** What deleting these employees would affect, for the delete-confirmation dialog. */
  async usage(ids: number[]): Promise<DeleteUsage> {
    if (ids.length === 1) return (await httpClient.get<DeleteUsage>(endpoints.employees.usageOne(ids[0]!))).data;
    return (await httpClient.post<DeleteUsage>(endpoints.employees.usage, { ids })).data;
  },
  /** Browser download of the CSV export (current filters, or the given ids). */
  exportCsv(params: Partial<EmployeeListParams> & EmployeeFilters, ids?: number[]) {
    const queryString = toQueryString({ ...params, page: undefined, per_page: undefined, ids: ids?.length ? ids.join(',') : undefined });
    window.location.href = `${httpClient.defaults.baseURL}${endpoints.employees.export}${queryString}`;
  },
  async uploadPhoto(id: number, file: File): Promise<string> {
    const body = new FormData();
    body.append('photo', file);
    const { data } = await httpClient.post<{ photo_url: string }>(endpoints.employees.photo(id), body, { headers: { 'Content-Type': 'multipart/form-data' } });
    return data.photo_url;
  },
  async removePhoto(id: number): Promise<void> {
    await httpClient.delete(endpoints.employees.photo(id));
  },
  /** Next free badge (EMP0031 …) to pre-fill the create form. */
  async nextBadge(): Promise<string> {
    const { data } = await httpClient.get<{ badge_id: string }>(endpoints.employees.nextBadge);
    return data.badge_id;
  },
  /** "Create New …" from a dropdown: adds a department, work type, tag … and returns it. */
  async createLookup(type: LookupType, name: string, parentId?: string): Promise<{ id: number; name: string }> {
    const { data } = await httpClient.post<{ id: number; name: string }>(endpoints.lookups.create(type), { name, parent_id: parentId ? Number(parentId) : undefined });
    return data;
  },
  async people(permission: string): Promise<ScopedPeople> {
    const { data } = await httpClient.get<ScopedPeople>(endpoints.lookups.people, { params: { permission } });
    return data;
  },
  async lookups(): Promise<EmployeeLookups> {
    const { data } = await httpClient.get<EmployeeLookups>(endpoints.lookups.employee);
    return data;
  },
};
