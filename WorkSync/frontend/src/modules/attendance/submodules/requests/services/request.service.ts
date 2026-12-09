import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AttendanceRequest, BulkResult, RequestBody, RequestList, RequestListParams } from '../types/request.types';

export const attendanceRequestService = {
  async list(params: RequestListParams): Promise<RequestList> {
    const { data } = await httpClient.get<RequestList>(endpoints.attendance.requests + toQueryString({ ...params }));
    return data;
  },
  async create(body: RequestBody): Promise<AttendanceRequest> {
    const { data } = await httpClient.post<AttendanceRequest>(endpoints.attendance.requests, body);
    return data;
  },
  async update(id: number, body: RequestBody): Promise<AttendanceRequest> {
    const { data } = await httpClient.put<AttendanceRequest>(endpoints.attendance.request(id), body);
    return data;
  },
  async remove(id: number): Promise<void> {
    await httpClient.delete(endpoints.attendance.request(id));
  },
  async decide(id: number, decision: 'approve' | 'reject', reason?: string): Promise<AttendanceRequest> {
    const { data } = await httpClient.post<AttendanceRequest>(endpoints.attendance.requestDecision(id, decision), { reason });
    return data;
  },
  async bulk(decision: 'approve' | 'reject', ids: number[], reason?: string): Promise<BulkResult> {
    const { data } = await httpClient.post<BulkResult>(endpoints.attendance.requestsBulk(decision), { ids, reason });
    return data;
  },
};
