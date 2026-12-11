import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { LeavePreview, LeaveRequest, LeaveRequestBody, LeaveRequestPage, MyRequestParams, PreviewParams } from '../types/leaveRequest.types';

const api = endpoints.leave;

/** Multipart body: the form as JSON in `data`, plus the optional attachment. */
const form = (body: LeaveRequestBody, file?: File | null) => {
  const data = new FormData();
  data.append('data', JSON.stringify(body));
  if (file) data.append('attachment', file);
  return data;
};

/** Leave → My Leave Requests. */
export const leaveRequestService = {
  async list(params: MyRequestParams): Promise<LeaveRequestPage> { return (await httpClient.get<LeaveRequestPage>(api.myRequests + toQueryString({ ...params }))).data; },
  async preview(params: PreviewParams): Promise<LeavePreview> { return (await httpClient.get<LeavePreview>(api.myRequestsPreview + toQueryString({ ...params }))).data; },
  async create(body: LeaveRequestBody, file?: File | null): Promise<LeaveRequest> { return (await httpClient.post<LeaveRequest>(api.myRequests, form(body, file))).data; },
  async update(id: number, body: LeaveRequestBody, file?: File | null): Promise<LeaveRequest> { return (await httpClient.put<LeaveRequest>(api.myRequest(id), form(body, file))).data; },
  async cancel(id: number): Promise<LeaveRequest> { return (await httpClient.post<LeaveRequest>(api.myRequestCancel(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.myRequest(id)); },
};
