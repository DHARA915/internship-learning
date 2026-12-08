import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workTypeRequestService, type WorkTypeRequestInput, type WorkTypeRequestListParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useWorkTypeRequests = (params: WorkTypeRequestListParams) =>
  useQuery({ queryKey: queryKeys.workTypeRequests.list(params), queryFn: () => workTypeRequestService.list(params), placeholderData: keepPreviousData });

/** The signed-in employee's work type ("Your work type" badge). */
export const useMyWorkType = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.workTypeRequests.myWorkType(), queryFn: workTypeRequestService.myWorkType, enabled });

/** Form data (employees with their work type, work types); fetched only while the form is open. */
export const useWorkTypeRequestOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.workTypeRequests.options(), queryFn: workTypeRequestService.options, enabled, staleTime: 60_000 });

export const useWorkTypeRequestComments = (id: number | null) =>
  useQuery({ queryKey: queryKeys.workTypeRequests.comments(id ?? 0), queryFn: () => workTypeRequestService.comments(id!), enabled: !!id });

export function useWorkTypeRequestMutations() {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.workTypeRequests.all }), queryClient.invalidateQueries({ queryKey: queryKeys.rotationAssigns.all })]);
  return {
    save: useMutation({ mutationFn: ({ id, input }: { id?: number; input: WorkTypeRequestInput }) => workTypeRequestService.save(input, id), onSuccess: refresh }),
    approve: useMutation({ mutationFn: (id: number) => workTypeRequestService.approve(id), onSuccess: refresh }),
    reject: useMutation({ mutationFn: (id: number) => workTypeRequestService.reject(id), onSuccess: refresh }),
    bulk: useMutation({ mutationFn: ({ action, ids }: { action: 'approve' | 'reject'; ids: number[] }) => workTypeRequestService.bulk(action, ids), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => workTypeRequestService.remove(ids), onSuccess: refresh }),
    comment: useMutation({ mutationFn: ({ id, comment }: { id: number; comment: string }) => workTypeRequestService.addComment(id, comment), onSuccess: refresh }),
  };
}
