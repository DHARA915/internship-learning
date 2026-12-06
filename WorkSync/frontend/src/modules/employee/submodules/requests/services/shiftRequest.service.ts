import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ShiftRequest, ShiftRequestComment, ShiftRequestInput, ShiftRequestListParams, ShiftRequestOptions, MyShift } from '../types/shiftRequest.types';

const e = endpoints.shiftRequests;

/** /api/shift-requests */
export const shiftRequestService = {
  list: async (params: ShiftRequestListParams) => (await httpClient.get<{ data: ShiftRequest[] }>(e.list + toQueryString({ ...params }))).data.data,
  options: async () => (await httpClient.get<ShiftRequestOptions>(e.options)).data,
  myShift: async () => (await httpClient.get<MyShift>(e.myShift)).data,
  save: async (input: ShiftRequestInput, id?: number) =>
    (id ? await httpClient.put<ShiftRequest>(e.byId(id), input) : await httpClient.post<ShiftRequest>(e.list, input)).data,
  approve: async (id: number) => (await httpClient.post<ShiftRequest>(e.action(id, 'approve'))).data,
  reject: async (id: number) => (await httpClient.post<ShiftRequest>(e.action(id, 'reject'))).data,
  respond: async (id: number, available: boolean) => (await httpClient.post<ShiftRequest>(e.action(id, 'respond'), { available })).data,
  /** Approve / Reject Requests: rows the user may not decide are skipped. */
  bulk: async (action: 'approve' | 'reject', ids: number[]) => (await httpClient.post<{ done: number; skipped: number }>(e.bulk(action), { ids })).data,
  remove: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(e.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(e.bulk('delete'), { ids });
    return data.deleted;
  },
  comments: async (id: number) => (await httpClient.get<{ data: ShiftRequestComment[] }>(e.action(id, 'comments'))).data.data,
  addComment: async (id: number, comment: string) => (await httpClient.post<{ data: ShiftRequestComment[] }>(e.action(id, 'comments'), { comment })).data.data,
  /** Downloads the CSV (the current filters, or only the selected rows). */
  exportCsv(params: ShiftRequestListParams, ids?: number[]) {
    window.location.href = `${httpClient.defaults.baseURL}${e.export}${toQueryString({ ...params, ids: ids?.length ? ids.join(',') : undefined })}`;
  },
};
