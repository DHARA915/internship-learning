import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leaveApprovalService } from '@/modules/leave';
import type { ApprovalParams } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** Leave Requests: the requests of the people the signed-in approver's scope reaches, paged. */
export const useLeaveApprovals = (params: ApprovalParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.approvals(params), queryFn: () => leaveApprovalService.list(params), placeholderData: keepPreviousData, enabled });

/** One request with the employee's balance and who else is off (the details window). */
export const useLeaveApproval = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.approval(id ?? 0), queryFn: () => leaveApprovalService.get(id!), enabled: id !== null });

/** Approve, reject, cancel (HR) and the bulk versions. Every success refreshes all leave lists: a decision also moves the balances. */
export function useLeaveApprovalMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
  return {
    approve: useMutation({ mutationFn: (id: number) => leaveApprovalService.approve(id), onSuccess: refresh }),
    reject: useMutation({ mutationFn: (input: { id: number; reason: string }) => leaveApprovalService.reject(input.id, input.reason), onSuccess: refresh }),
    cancel: useMutation({ mutationFn: (id: number) => leaveApprovalService.cancel(id), onSuccess: refresh }),
    bulk: useMutation({ mutationFn: (input: { decision: 'approve' | 'reject'; ids: number[]; reason?: string }) => leaveApprovalService.bulk(input.decision, input.ids, input.reason), onSuccess: refresh }),
  };
}
