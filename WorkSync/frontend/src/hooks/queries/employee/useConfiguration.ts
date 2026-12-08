import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { configurationService, type ConfigListParams, type ConfigType } from '@/modules/employee';

export const useConfigurationList = <T extends ConfigType>(type: T, params: ConfigListParams) =>
  useQuery({ queryKey: queryKeys.configuration.list(type, params), queryFn: () => configurationService.list(type, params), placeholderData: keepPreviousData });

/**
 * Create / update / delete. The lists feed other tabs (shifts → schedules and rotations) and the employee
 * form's dropdowns, so all of them refresh.
 */
export function useConfigurationMutations(type: ConfigType) {
  const qc = useQueryClient();
  const onSuccess = () => Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.configuration.all }),
    qc.invalidateQueries({ queryKey: queryKeys.employees.lookups() }),
    // The request and rotation forms list shifts, work types and rotations too.
    qc.invalidateQueries({ queryKey: queryKeys.shiftRequests.all }),
    qc.invalidateQueries({ queryKey: queryKeys.workTypeRequests.all }),
    qc.invalidateQueries({ queryKey: queryKeys.rotationAssigns.all }),
    qc.invalidateQueries({ queryKey: queryKeys.shiftRoster.all }),
  ]);
  return {
    create: useMutation({ mutationFn: (body: Record<string, unknown>) => configurationService.create(type, body), onSuccess }),
    update: useMutation({ mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => configurationService.update(type, id, body), onSuccess }),
    remove: useMutation({ mutationFn: (ids: number[]) => configurationService.remove(type, ids), onSuccess }),
  };
}
