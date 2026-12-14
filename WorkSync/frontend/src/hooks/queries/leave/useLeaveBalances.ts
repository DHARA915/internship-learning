import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignedLeaveService, leaveBalanceService } from '@/modules/leave';
import type { AdjustBalanceBody, AssignLeaveBody, LeaveBalanceParams } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** Leave Balance page: my balances (`view` own) or my team's (`team`). `enabled` false = the tab is not allowed. */
export const useLeaveBalances = (params: LeaveBalanceParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.balances(params), queryFn: () => leaveBalanceService.list(params), placeholderData: keepPreviousData, enabled });

/** Assigned Leave page: every balance the HR scope reaches. */
export const useAssignedLeaves = (params: LeaveBalanceParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.assigned(params), queryFn: () => assignedLeaveService.list(params), placeholderData: keepPreviousData, enabled });

/** The history of one balance (opened from the details window). */
export const useBalanceLedger = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.ledger(id ?? 0), queryFn: () => leaveBalanceService.ledger(id!), enabled: id !== null });

/** What deleting this balance would affect (the delete-confirmation dialog). */
export const useAssignedLeaveUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.balanceUsage(id ?? 0), queryFn: () => assignedLeaveService.usage(id!), enabled: id !== null });

/** Assign, change, remove: every success refreshes all leave lists (balances are also read by the request pages later). */
export function useAssignedLeaveMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
  return {
    assign: useMutation({ mutationFn: (body: AssignLeaveBody) => assignedLeaveService.assign(body), onSuccess: refresh }),
    adjust: useMutation({ mutationFn: (input: { id: number; body: AdjustBalanceBody }) => assignedLeaveService.adjust(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => assignedLeaveService.remove(id), onSuccess: refresh }),
  };
}
