import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { SalaryComponent, SalaryComponentBody, SalaryComponentDetail, SalaryComponentParams } from '../types/salaryComponent.types';

const api = endpoints.payroll;

/** Payroll → Configuration → Allowances and Deductions. */
export const salaryComponentService = {
  async list(params: SalaryComponentParams): Promise<SalaryComponent[]> { return (await httpClient.get<{ data: SalaryComponent[] }>(api.salaryComponents + toQueryString({ ...params }))).data.data; },
  async get(id: number): Promise<SalaryComponentDetail> { return (await httpClient.get<SalaryComponentDetail>(api.salaryComponent(id))).data; },
  async create(body: SalaryComponentBody): Promise<SalaryComponent> { return (await httpClient.post<SalaryComponent>(api.salaryComponents, body)).data; },
  async update(id: number, body: SalaryComponentBody): Promise<SalaryComponent> { return (await httpClient.put<SalaryComponent>(api.salaryComponent(id), body)).data; },
  async setActive(id: number, isActive: boolean): Promise<SalaryComponent> { return (await httpClient.post<SalaryComponent>(api.salaryComponentAction(id, isActive ? 'restore' : 'archive'))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.salaryComponent(id)); },
};
