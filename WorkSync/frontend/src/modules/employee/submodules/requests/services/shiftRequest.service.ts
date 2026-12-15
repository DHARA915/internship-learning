import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { ShiftRequest, ShiftRequestComment, ShiftRequestInput, ShiftRequestListParams, ShiftRequestOptions, MyShift } from '../types/shiftRequest.types';

const shiftRequestsEndpoints = endpoints.shiftRequests;

/** /api/shift-requests */
export const shiftRequestService = {
  list: async (params: ShiftRequestListParams) => (await httpClient.get<{ data: ShiftRequest[] }>(shiftRequestsEndpoints.list + toQueryString({ ...params }))).data.data,
  options: async () => (await httpClient.get<ShiftRequestOptions>(shiftRequestsEndpoints.options)).data,
  myShift: async () => (await httpClient.get<MyShift>(shiftRequestsEndpoints.myShift)).data,
  save: async (input: ShiftRequestInput, id?: number) =>
    (id ? await httpClient.put<ShiftRequest>(shiftRequestsEndpoints.byId(id), input) : await httpClient.post<ShiftRequest>(shiftRequestsEndpoints.list, input)).data,
  approve: async (id: number) => (await httpClient.post<ShiftRequest>(shiftRequestsEndpoints.action(id, 'approve'))).data,
  reject: async (id: number) => (await httpClient.post<ShiftRequest>(shiftRequestsEndpoints.action(id, 'reject'))).data,
  respond: async (id: number, available: boolean) => (await httpClient.post<ShiftRequest>(shiftRequestsEndpoints.action(id, 'respond'), { available })).data,
  /** Approve / Reject Requests: rows the user may not decide are skipped. */
  bulk: async (action: 'approve' | 'reject', ids: number[]) => (await httpClient.post<{ done: number; skipped: number }>(shiftRequestsEndpoints.bulk(action), { ids })).data,
  remove: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(shiftRequestsEndpoints.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(shiftRequestsEndpoints.bulk('delete'), { ids });
    return data.deleted;
  },
  /** What deleting these requests would take with them (their comments), for the delete-confirmation dialog. */
  usage: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.get<DeleteUsage>(shiftRequestsEndpoints.action(ids[0]!, 'usage'))
      : await httpClient.post<DeleteUsage>(shiftRequestsEndpoints.usage, { ids });
    return data;
  },
  comments: async (id: number) => (await httpClient.get<{ data: ShiftRequestComment[] }>(shiftRequestsEndpoints.action(id, 'comments'))).data.data,
  addComment: async (id: number, comment: string) => (await httpClient.post<{ data: ShiftRequestComment[] }>(shiftRequestsEndpoints.action(id, 'comments'), { comment })).data.data,
  /** Downloads the CSV (the current filters, or only the selected rows). */
  exportCsv(params: ShiftRequestListParams, ids?: number[]) {
    window.location.href = `${httpClient.defaults.baseURL}${shiftRequestsEndpoints.export}${toQueryString({ ...params, ids: ids?.length ? ids.join(',') : undefined })}`;
  },
};
