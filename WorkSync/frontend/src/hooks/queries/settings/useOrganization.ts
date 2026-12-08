import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { organizationService, type OrgListParams, type OrgType } from '@/modules/settings';

export const useOrganizationList = <T extends OrgType>(type: T, params: OrgListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.organization.list(type, params), queryFn: () => organizationService.list(type, params), placeholderData: keepPreviousData, enabled });

/** Create / update / delete. Dropdowns in employee and contract forms use the same lists, so they refresh too. */
export function useOrganizationMutations(type: OrgType) {
  const queryClient = useQueryClient();
  const onSuccess = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.organization.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.employees.lookups() }),
  ]);
  return {
    create: useMutation({ mutationFn: (body: Record<string, unknown>) => organizationService.create(type, body), onSuccess }),
    update: useMutation({ mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => organizationService.update(type, id, body), onSuccess }),
    remove: useMutation({ mutationFn: (ids: number[]) => organizationService.remove(type, ids), onSuccess }),
  };
}
