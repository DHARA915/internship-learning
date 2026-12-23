import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type {
  DocumentFileContent, DocumentPreviewKind, DocumentRequest, DocumentRequestInput, DocumentRequestItem, DocumentRequestListParams, DocumentRequestOptions, DocumentUploadInput,
} from '../types/documentRequest.types';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';

const documentRequestsEndpoints = endpoints.documentRequests;
type Bulk = { done: number; skipped: number };

/** /api/document-requests — requests (accordions) and each employee's document (item). */
export const documentRequestService = {
  list: async (params: DocumentRequestListParams) => (await httpClient.get<{ data: DocumentRequest[] }>(documentRequestsEndpoints.list + toQueryString({ ...params }))).data.data,
  options: async () => (await httpClient.get<DocumentRequestOptions>(documentRequestsEndpoints.options)).data,
  save: async (input: DocumentRequestInput, id?: number) =>
    (id ? await httpClient.put<DocumentRequest>(documentRequestsEndpoints.byId(id), input) : await httpClient.post<DocumentRequest>(documentRequestsEndpoints.list, input)).data,
  remove: async (ids: number[]) => (ids.length === 1
    ? await httpClient.delete<{ deleted: number }>(documentRequestsEndpoints.byId(ids[0]!))
    : await httpClient.post<{ deleted: number }>(documentRequestsEndpoints.bulkDelete, { ids })).data.deleted,
  /** What deleting these document requests would take with them (every employee's document in them), for the delete-confirmation dialog. */
  usage: async (ids: number[]) => (ids.length === 1
    ? await httpClient.get<DeleteUsage>(documentRequestsEndpoints.groupUsage(ids[0]!))
    : await httpClient.post<DeleteUsage>(documentRequestsEndpoints.usage, { ids })).data,

  /** Upload / replace the file and set its dates (multipart; the file may be left out to change only the dates). */
  upload: async (id: number, input: DocumentUploadInput) => {
    const form = new FormData();
    // Text fields before the file, so the server has them while the file streams in.
    form.append('issue_date', input.issue_date);
    form.append('expiry_date', input.expiry_date);
    form.append('version', String(input.version));
    if (input.file) form.append('file', input.file);
    return (await httpClient.put<DocumentRequestItem>(documentRequestsEndpoints.item(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  /** An uploaded file's own content, for its preview: the first part of a text file, or the file itself. */
  fileContent: async (url: string, kind: DocumentPreviewKind): Promise<DocumentFileContent> => {
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) throw new Error(String(response.status));
    const blob = await response.blob();
    if (kind === 'text') return { text: (await blob.text()).slice(0, 20000) };
    return { file: kind === 'pdf' ? new Blob([blob], { type: 'application/pdf' }) : blob };
  },
  removeFile: async (id: number, version: number) => (await httpClient.delete<DocumentRequestItem>(`${documentRequestsEndpoints.itemFile(id)}?version=${version}`)).data,
  approve: async (id: number, version: number) => (await httpClient.post<DocumentRequestItem>(documentRequestsEndpoints.itemAction(id, 'approve'), { version })).data,
  reject: async (id: number, reason: string, version: number) => (await httpClient.post<DocumentRequestItem>(documentRequestsEndpoints.itemAction(id, 'reject'), { reason, version })).data,
  /** Asks again for a rejected document (back to pending, the rejected file removed). */
  requestAgain: async (id: number, version: number) => (await httpClient.post<DocumentRequestItem>(documentRequestsEndpoints.itemAction(id, 'request-again'), { version })).data,
  bulkApprove: async (ids: number[]) => (await httpClient.post<Bulk>(documentRequestsEndpoints.itemBulk('approve'), { ids })).data,
  bulkReject: async (ids: number[], reason: string) => (await httpClient.post<Bulk>(documentRequestsEndpoints.itemBulk('reject'), { ids, reason })).data,
  removeItems: async (ids: number[]) => (ids.length === 1
    ? await httpClient.delete<{ deleted: number }>(documentRequestsEndpoints.item(ids[0]!))
    : await httpClient.post<{ deleted: number }>(documentRequestsEndpoints.itemBulk('delete'), { ids })).data.deleted,
};
