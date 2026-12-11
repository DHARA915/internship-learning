import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ApprovalParams, BulkDecisionResult, LeaveApproval, LeaveApprovalDetail, LeaveApprovalPage } from '../types/leaveApproval.types';

const api = endpoints.leave;

/** Leave → Leave Requests (approve, reject, HR cancel). */
export const leaveApprovalService = {
  async list(params: ApprovalParams): Promise<LeaveApprovalPage> { return (await httpClient.get<LeaveApprovalPage>(api.requests + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<LeaveApprovalDetail> { return (await httpClient.get<LeaveApprovalDetail>(api.request(id))).data; },
  async approve(id: number, reason?: string): Promise<LeaveApproval> { return (await httpClient.post<LeaveApproval>(api.requestAction(id, 'approve'), { reason })).data; },
  async reject(id: number, reason: string): Promise<LeaveApproval> { return (await httpClient.post<LeaveApproval>(api.requestAction(id, 'reject'), { reason })).data; },
  async cancel(id: number, reason?: string): Promise<LeaveApproval> { return (await httpClient.post<LeaveApproval>(api.requestAction(id, 'cancel'), { reason })).data; },
  async bulk(decision: 'approve' | 'reject', ids: number[], reason?: string): Promise<BulkDecisionResult> { return (await httpClient.post<BulkDecisionResult>(api.requestsBulk(decision), { ids, reason })).data; },
};
