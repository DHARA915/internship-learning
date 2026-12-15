import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { LeaveType, LeaveTypeBody, LeaveTypeParams } from '../types/leaveType.types';

const api = endpoints.leave;

/** Leave → Leave Types. */
export const leaveTypeService = {
  async list(params: LeaveTypeParams): Promise<LeaveType[]> { return (await httpClient.get<{ data: LeaveType[] }>(api.leaveTypes + toQueryString({ ...params }))).data.data; },
  async create(body: LeaveTypeBody): Promise<LeaveType> { return (await httpClient.post<LeaveType>(api.leaveTypes, body)).data; },
  async update(id: number, body: LeaveTypeBody): Promise<LeaveType> { return (await httpClient.put<LeaveType>(api.leaveType(id), body)).data; },
  async setActive(id: number, isActive: boolean): Promise<LeaveType> { return (await httpClient.patch<LeaveType>(api.leaveTypeActive(id), { is_active: isActive })).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.leaveTypeUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.leaveType(id)); },
};
