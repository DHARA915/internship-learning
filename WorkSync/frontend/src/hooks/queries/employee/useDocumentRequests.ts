import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentRequestService, type DocumentPreviewKind, type DocumentRequestInput, type DocumentRequestListParams, type DocumentUploadInput } from '@/modules/employee';
import { ApiError } from '@/services/http/apiError';
import { queryKeys } from '../queryKeys';

export const useDocumentRequests = (params: DocumentRequestListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.documentRequests.list(params), queryFn: () => documentRequestService.list(params), placeholderData: keepPreviousData, enabled });

/** Employees that can be asked for a document; fetched only while the form is open. */
export const useDocumentRequestOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.documentRequests.options(), queryFn: documentRequestService.options, enabled, staleTime: 60_000 });

/** The content of an uploaded file, for its preview in the details window. Kept only while it is on screen. */
export const useDocumentFile = (url: string | null, kind: DocumentPreviewKind | null) =>
  useQuery({
    queryKey: queryKeys.documentRequests.file(url ?? ''), queryFn: () => documentRequestService.fileContent(url!, kind!), enabled: url !== null && kind !== null,
    staleTime: Infinity, gcTime: 0, retry: false,
  });

export function useDocumentRequestMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.documentRequests.all });
  // Approve / reject also change the employee's profile Documents tab.
  const refreshProfile = () => Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: [...queryKeys.employees.all, 'documents'] })]);
  // Someone else changed it first (409): load the latest so the user sees what changed.
  const onError = (error: Error) => { if (error instanceof ApiError && error.status === 409) void refresh(); };
  return {
    save: useMutation({ mutationFn: ({ id, input }: { id?: number; input: DocumentRequestInput }) => documentRequestService.save(input, id), onSuccess: refresh, onError }),
    remove: useMutation({ mutationFn: (ids: number[]) => documentRequestService.remove(ids), onSuccess: refresh }),
    upload: useMutation({ mutationFn: ({ id, input }: { id: number; input: DocumentUploadInput }) => documentRequestService.upload(id, input), onSuccess: refresh, onError }),
    removeFile: useMutation({ mutationFn: ({ id, version }: { id: number; version: number }) => documentRequestService.removeFile(id, version), onSuccess: refresh, onError }),
    approve: useMutation({ mutationFn: ({ id, version }: { id: number; version: number }) => documentRequestService.approve(id, version), onSuccess: refreshProfile, onError }),
    reject: useMutation({ mutationFn: ({ id, reason, version }: { id: number; reason: string; version: number }) => documentRequestService.reject(id, reason, version), onSuccess: refreshProfile, onError }),
    requestAgain: useMutation({ mutationFn: ({ id, version }: { id: number; version: number }) => documentRequestService.requestAgain(id, version), onSuccess: refresh, onError }),
    bulkApprove: useMutation({ mutationFn: (ids: number[]) => documentRequestService.bulkApprove(ids), onSuccess: refreshProfile }),
    bulkReject: useMutation({ mutationFn: ({ ids, reason }: { ids: number[]; reason: string }) => documentRequestService.bulkReject(ids, reason), onSuccess: refreshProfile }),
    removeItems: useMutation({ mutationFn: (ids: number[]) => documentRequestService.removeItems(ids), onSuccess: refresh }),
  };
}
