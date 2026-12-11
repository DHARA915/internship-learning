import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { CompanyLeave, CompanyLeaveBody } from '../types/companyLeave.types';

const api = endpoints.leave;

/** Leave → Company Leaves (weekly offs). */
export const companyLeaveService = {
  async list(): Promise<CompanyLeave[]> { return (await httpClient.get<{ data: CompanyLeave[] }>(api.companyLeaves)).data.data; },
  async create(body: CompanyLeaveBody): Promise<CompanyLeave> { return (await httpClient.post<CompanyLeave>(api.companyLeaves, body)).data; },
  async update(id: number, body: CompanyLeaveBody): Promise<CompanyLeave> { return (await httpClient.put<CompanyLeave>(api.companyLeave(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.companyLeave(id)); },
};
