import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leaveRequestService } from '@/modules/leave';
import type { LeaveRequestBody, MyRequestParams, PreviewParams } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** My Leave Requests: the signed-in employee's own, paged. */
export const useMyLeaveRequests = (params: MyRequestParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.myRequests(params), queryFn: () => leaveRequestService.list(params), placeholderData: keepPreviousData, enabled });

/** The live check under the apply form (days counted, days free, the first problem per field). Off until the type and both dates are chosen. */
export const useLeavePreview = (params: PreviewParams | null) =>
  useQuery({ queryKey: queryKeys.leave.preview(params ?? {}), queryFn: () => leaveRequestService.preview(params!), enabled: params !== null, placeholderData: keepPreviousData });

/** Apply, change, cancel, delete. Every success refreshes all leave lists: a request also moves the balances. */
export function useLeaveRequestMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
  return {
    create: useMutation({ mutationFn: (input: { body: LeaveRequestBody; file?: File | null }) => leaveRequestService.create(input.body, input.file), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: LeaveRequestBody; file?: File | null }) => leaveRequestService.update(input.id, input.body, input.file), onSuccess: refresh }),
    cancel: useMutation({ mutationFn: (id: number) => leaveRequestService.cancel(id), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => leaveRequestService.remove(id), onSuccess: refresh }),
  };
}
