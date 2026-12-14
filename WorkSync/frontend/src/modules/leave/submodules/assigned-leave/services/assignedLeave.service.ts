import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { LeaveBalance, LeaveBalancePage, LeaveBalanceParams } from '../../leave-balance/types/leaveBalance.types';
import type { AdjustBalanceBody, AssignLeaveBody } from '../types/assignedLeave.types';

const api = endpoints.leave;

/** Leave → Assigned Leave (HR): every balance in scope, and giving, changing and removing leave days. */
export const assignedLeaveService = {
  async list(params: LeaveBalanceParams): Promise<LeaveBalancePage> { return (await httpClient.get<LeaveBalancePage>(api.assignedLeaves + toQueryString({ ...params }))).data; },
  async assign(body: AssignLeaveBody): Promise<{ created: number }> { return (await httpClient.post<{ created: number }>(api.assignedLeaves, body)).data; },
  async adjust(id: number, body: AdjustBalanceBody): Promise<LeaveBalance> { return (await httpClient.put<LeaveBalance>(api.assignedLeave(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.assignedLeaveUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.assignedLeave(id)); },
};
