import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { CtcBreakup, CtcPreviewBody, SalaryStructure, SalaryStructureBody, SalaryStructureDetail, SalaryStructureOption, SalaryStructureParams } from '../types/salaryStructure.types';

const api = endpoints.payroll;

/** Payroll → Configuration → Salary Structures. */
export const salaryStructureService = {
  async list(params: SalaryStructureParams): Promise<SalaryStructure[]> { return (await httpClient.get<{ data: SalaryStructure[] }>(api.salaryStructures + toQueryString({ ...params }))).data.data; },
  /** The structures a contract can choose from (readable by anyone who may create or edit contracts). */
  async options(): Promise<SalaryStructureOption[]> { return (await httpClient.get<{ data: SalaryStructureOption[] }>(api.salaryStructureOptions)).data.data; },
  /** The monthly pay worked out from a yearly basic salary and a saved structure, or chosen components that are not saved yet. */
  async preview(body: CtcPreviewBody): Promise<CtcBreakup> { return (await httpClient.post<CtcBreakup>(api.salaryStructurePreview, body)).data; },
  async get(id: number): Promise<SalaryStructureDetail> { return (await httpClient.get<SalaryStructureDetail>(api.salaryStructure(id))).data; },
  async create(body: SalaryStructureBody): Promise<SalaryStructureDetail> { return (await httpClient.post<SalaryStructureDetail>(api.salaryStructures, body)).data; },
  async update(id: number, body: SalaryStructureBody): Promise<SalaryStructureDetail> { return (await httpClient.put<SalaryStructureDetail>(api.salaryStructure(id), body)).data; },
  async setActive(id: number, isActive: boolean): Promise<SalaryStructureDetail> { return (await httpClient.post<SalaryStructureDetail>(api.salaryStructureAction(id, isActive ? 'restore' : 'archive'))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.salaryStructure(id)); },
};
