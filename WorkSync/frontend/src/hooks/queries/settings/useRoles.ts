import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { roleService, type CreateRoleInput, type UpdateRoleInput } from '@/modules/settings';

export const useRoles = () => useQuery({ queryKey: queryKeys.roles.all, queryFn: roleService.list });

export function useRoleMutations() {
  const queryClient = useQueryClient();
  // Role changes can change what the signed-in user may do, and the assignable-role list.
  const onSuccess = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.roles.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() }),
  ]);
  return {
    create: useMutation({ mutationFn: (input: CreateRoleInput) => roleService.create(input), onSuccess }),
    update: useMutation({ mutationFn: ({ id, input }: { id: number; input: UpdateRoleInput }) => roleService.update(id, input), onSuccess }),
    remove: useMutation({ mutationFn: (id: number) => roleService.remove(id), onSuccess }),
  };
}
