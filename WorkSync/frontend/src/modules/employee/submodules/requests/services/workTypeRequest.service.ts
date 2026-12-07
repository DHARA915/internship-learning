import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { MyWorkType, WorkTypeRequest, WorkTypeRequestComment, WorkTypeRequestInput, WorkTypeRequestListParams, WorkTypeRequestOptions } from '../types/workTypeRequest.types';

const e = endpoints.workTypeRequests;

/** /api/work-type-requests */
export const workTypeRequestService = {
  list: async (params: WorkTypeRequestListParams) => (await httpClient.get<{ data: WorkTypeRequest[] }>(e.list + toQueryString({ ...params }))).data.data,
  myWorkType: async () => (await httpClient.get<MyWorkType>(e.myWorkType)).data,
  options: async () => (await httpClient.get<WorkTypeRequestOptions>(e.options)).data,
  save: async (input: WorkTypeRequestInput, id?: number) =>
    (id ? await httpClient.put<WorkTypeRequest>(e.byId(id), input) : await httpClient.post<WorkTypeRequest>(e.list, input)).data,
  approve: async (id: number) => (await httpClient.post<WorkTypeRequest>(e.action(id, 'approve'))).data,
  reject: async (id: number) => (await httpClient.post<WorkTypeRequest>(e.action(id, 'reject'))).data,
  /** Approve / Reject Requests: rows the user may not decide are skipped. */
  bulk: async (action: 'approve' | 'reject', ids: number[]) => (await httpClient.post<{ done: number; skipped: number }>(e.bulk(action), { ids })).data,
  remove: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(e.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(e.bulk('delete'), { ids });
    return data.deleted;
  },
  comments: async (id: number) => (await httpClient.get<{ data: WorkTypeRequestComment[] }>(e.action(id, 'comments'))).data.data,
  addComment: async (id: number, comment: string) => (await httpClient.post<{ data: WorkTypeRequestComment[] }>(e.action(id, 'comments'), { comment })).data.data,
  /** Downloads the CSV (the current filters, or only the selected rows). */
  exportCsv(params: WorkTypeRequestListParams, ids?: number[]) {
    window.location.href = `${httpClient.defaults.baseURL}${e.export}${toQueryString({ ...params, ids: ids?.length ? ids.join(',') : undefined })}`;
  },
};
