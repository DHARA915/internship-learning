import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shiftRequestService, type ShiftRequestInput, type ShiftRequestListParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useShiftRequests = (params: ShiftRequestListParams) =>
  useQuery({ queryKey: queryKeys.shiftRequests.list(params), queryFn: () => shiftRequestService.list(params), placeholderData: keepPreviousData });

/** Form data (employees, swap partners, shifts); fetched only while the form is open. */
export const useShiftRequestOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.shiftRequests.options(), queryFn: shiftRequestService.options, enabled, staleTime: 60_000 });

/** The signed-in employee's shift (Requests badge); refreshed live with the lists. */
export const useMyShift = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.shiftRequests.myShift(), queryFn: shiftRequestService.myShift, enabled });

export const useShiftRequestComments = (id: number | null) =>
  useQuery({ queryKey: queryKeys.shiftRequests.comments(id ?? 0), queryFn: () => shiftRequestService.comments(id!), enabled: !!id });

/** Every change refreshes both tabs (a swap shows in Shift Allocations). */
export function useShiftRequestMutations() {
  const queryClient = useQueryClient();
  // An approved request changes the employee's shift: the roster and rotation lists follow.
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.shiftRequests.all }), queryClient.invalidateQueries({ queryKey: queryKeys.shiftRoster.all }), queryClient.invalidateQueries({ queryKey: queryKeys.rotationAssigns.all })]);
  return {
    save: useMutation({ mutationFn: ({ id, input }: { id?: number; input: ShiftRequestInput }) => shiftRequestService.save(input, id), onSuccess: refresh }),
    approve: useMutation({ mutationFn: (id: number) => shiftRequestService.approve(id), onSuccess: refresh }),
    reject: useMutation({ mutationFn: (id: number) => shiftRequestService.reject(id), onSuccess: refresh }),
    respond: useMutation({ mutationFn: ({ id, available }: { id: number; available: boolean }) => shiftRequestService.respond(id, available), onSuccess: refresh }),
    bulk: useMutation({ mutationFn: ({ action, ids }: { action: 'approve' | 'reject'; ids: number[] }) => shiftRequestService.bulk(action, ids), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => shiftRequestService.remove(ids), onSuccess: refresh }),
    comment: useMutation({ mutationFn: ({ id, comment }: { id: number; comment: string }) => shiftRequestService.addComment(id, comment), onSuccess: refresh }),
  };
}
