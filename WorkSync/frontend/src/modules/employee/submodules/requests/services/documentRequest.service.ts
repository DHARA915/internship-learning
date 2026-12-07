import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type {
  DocumentRequest, DocumentRequestInput, DocumentRequestItem, DocumentRequestListParams, DocumentRequestOptions, DocumentUploadInput,
} from '../types/documentRequest.types';

const e = endpoints.documentRequests;
type Bulk = { done: number; skipped: number };

/** /api/document-requests — requests (accordions) and each employee's document (item). */
export const documentRequestService = {
  list: async (params: DocumentRequestListParams) => (await httpClient.get<{ data: DocumentRequest[] }>(e.list + toQueryString({ ...params }))).data.data,
  options: async () => (await httpClient.get<DocumentRequestOptions>(e.options)).data,
  save: async (input: DocumentRequestInput, id?: number) =>
    (id ? await httpClient.put<DocumentRequest>(e.byId(id), input) : await httpClient.post<DocumentRequest>(e.list, input)).data,
  remove: async (ids: number[]) => (ids.length === 1
    ? await httpClient.delete<{ deleted: number }>(e.byId(ids[0]!))
    : await httpClient.post<{ deleted: number }>(e.bulkDelete, { ids })).data.deleted,

  /** Upload / replace the file and set its dates (multipart; the file may be left out to change only the dates). */
  upload: async (id: number, input: DocumentUploadInput) => {
    const form = new FormData();
    // Text fields before the file, so the server has them while the file streams in.
    form.append('issue_date', input.issue_date);
    form.append('expiry_date', input.expiry_date);
    form.append('version', String(input.version));
    if (input.file) form.append('file', input.file);
    return (await httpClient.put<DocumentRequestItem>(e.item(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeFile: async (id: number, version: number) => (await httpClient.delete<DocumentRequestItem>(`${e.itemFile(id)}?version=${version}`)).data,
  approve: async (id: number, version: number) => (await httpClient.post<DocumentRequestItem>(e.itemAction(id, 'approve'), { version })).data,
  reject: async (id: number, reason: string, version: number) => (await httpClient.post<DocumentRequestItem>(e.itemAction(id, 'reject'), { reason, version })).data,
  /** Asks again for a rejected document (back to pending, the rejected file removed). */
  requestAgain: async (id: number, version: number) => (await httpClient.post<DocumentRequestItem>(e.itemAction(id, 'request-again'), { version })).data,
  bulkApprove: async (ids: number[]) => (await httpClient.post<Bulk>(e.itemBulk('approve'), { ids })).data,
  bulkReject: async (ids: number[], reason: string) => (await httpClient.post<Bulk>(e.itemBulk('reject'), { ids, reason })).data,
  removeItems: async (ids: number[]) => (ids.length === 1
    ? await httpClient.delete<{ deleted: number }>(e.item(ids[0]!))
    : await httpClient.post<{ deleted: number }>(e.itemBulk('delete'), { ids })).data.deleted,
};
