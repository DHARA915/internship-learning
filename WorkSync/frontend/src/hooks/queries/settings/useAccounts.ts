import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { accountService, type AccountListParams, type CreateAccountInput } from '@/modules/settings';

export const useAccounts = (params: AccountListParams) =>
  useQuery({ queryKey: queryKeys.accounts.list(params), queryFn: () => accountService.list(params), placeholderData: keepPreviousData });

/** Employees without a login (for "Create login"). */
export const useAccountCandidates = (search: string, enabled = true) =>
  useQuery({ queryKey: queryKeys.accounts.candidates(search), queryFn: () => accountService.candidates(search), enabled });

/** Roles that can be assigned by hand, each flagged with whether the viewer may assign it. */
export const useAssignableRoles = (enabled = true) =>
  useQuery({ queryKey: queryKeys.accounts.roles(), queryFn: accountService.roles, enabled, staleTime: 60_000 });

export function useAccountMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
  return {
    create: useMutation({ mutationFn: (input: CreateAccountInput) => accountService.create(input), onSuccess }),
    setRoles: useMutation({
      mutationFn: ({ id, roleIds }: { id: number; roleIds: number[] }) => accountService.setRoles(id, roleIds),
      // Role counts on the Roles page change too.
      onSuccess: () => Promise.all([onSuccess(), queryClient.invalidateQueries({ queryKey: queryKeys.roles.all })]),
    }),
    resetPassword: useMutation({ mutationFn: (id: number) => accountService.resetPassword(id), onSuccess }),
    setActive: useMutation({ mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => accountService.setActive(id, isActive), onSuccess }),
    unlock: useMutation({ mutationFn: (id: number) => accountService.unlock(id), onSuccess }),
    revokeSessions: useMutation({ mutationFn: (id: number) => accountService.revokeSessions(id), onSuccess }),
  };
}
