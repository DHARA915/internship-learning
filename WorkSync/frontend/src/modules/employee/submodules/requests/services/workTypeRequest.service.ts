import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { MyWorkType, WorkTypeRequest, WorkTypeRequestComment, WorkTypeRequestInput, WorkTypeRequestListParams, WorkTypeRequestOptions } from '../types/workTypeRequest.types';

const workTypeRequestsEndpoints = endpoints.workTypeRequests;

/** /api/work-type-requests */
export const workTypeRequestService = {
  list: async (params: WorkTypeRequestListParams) => (await httpClient.get<{ data: WorkTypeRequest[] }>(workTypeRequestsEndpoints.list + toQueryString({ ...params }))).data.data,
  myWorkType: async () => (await httpClient.get<MyWorkType>(workTypeRequestsEndpoints.myWorkType)).data,
  options: async () => (await httpClient.get<WorkTypeRequestOptions>(workTypeRequestsEndpoints.options)).data,
  save: async (input: WorkTypeRequestInput, id?: number) =>
    (id ? await httpClient.put<WorkTypeRequest>(workTypeRequestsEndpoints.byId(id), input) : await httpClient.post<WorkTypeRequest>(workTypeRequestsEndpoints.list, input)).data,
  approve: async (id: number) => (await httpClient.post<WorkTypeRequest>(workTypeRequestsEndpoints.action(id, 'approve'))).data,
  reject: async (id: number) => (await httpClient.post<WorkTypeRequest>(workTypeRequestsEndpoints.action(id, 'reject'))).data,
  /** Approve / Reject Requests: rows the user may not decide are skipped. */
  bulk: async (action: 'approve' | 'reject', ids: number[]) => (await httpClient.post<{ done: number; skipped: number }>(workTypeRequestsEndpoints.bulk(action), { ids })).data,
  remove: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(workTypeRequestsEndpoints.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(workTypeRequestsEndpoints.bulk('delete'), { ids });
    return data.deleted;
  },
  /** What deleting these requests would take with them (their comments), for the delete-confirmation dialog. */
  usage: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.get<DeleteUsage>(workTypeRequestsEndpoints.action(ids[0]!, 'usage'))
      : await httpClient.post<DeleteUsage>(workTypeRequestsEndpoints.usage, { ids });
    return data;
  },
  comments: async (id: number) => (await httpClient.get<{ data: WorkTypeRequestComment[] }>(workTypeRequestsEndpoints.action(id, 'comments'))).data.data,
  addComment: async (id: number, comment: string) => (await httpClient.post<{ data: WorkTypeRequestComment[] }>(workTypeRequestsEndpoints.action(id, 'comments'), { comment })).data.data,
  /** Downloads the CSV (the current filters, or only the selected rows). */
  exportCsv(params: WorkTypeRequestListParams, ids?: number[]) {
    window.location.href = `${httpClient.defaults.baseURL}${workTypeRequestsEndpoints.export}${toQueryString({ ...params, ids: ids?.length ? ids.join(',') : undefined })}`;
  },
};
