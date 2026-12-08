import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rotationAssignService, type RotationAssignInput, type RotationAssignListParams, type RotationKind } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useRotationAssigns = (kind: RotationKind, params: RotationAssignListParams) =>
  useQuery({ queryKey: queryKeys.rotationAssigns.list(kind, params), queryFn: () => rotationAssignService.list(kind, params), placeholderData: keepPreviousData });

/** Form data (employees and rotations); fetched only while the form is open. */
export const useRotationOptions = (kind: RotationKind, enabled: boolean) =>
  useQuery({ queryKey: queryKeys.rotationAssigns.options(kind), queryFn: () => rotationAssignService.options(kind), enabled, staleTime: 30_000 });

/** Every change refreshes both lists (Active / Archived) and the roster, which shows rotations. */
export function useRotationAssignMutations(kind: RotationKind) {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.rotationAssigns.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.shiftRoster.all }),
    // Assigning a rotation closes the employee's pending requests, so those lists change too (profile tab and Requests pages).
    queryClient.invalidateQueries({ queryKey: queryKeys.shiftRequests.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.workTypeRequests.all }),
  ]);
  return {
    create: useMutation({ mutationFn: (input: RotationAssignInput) => rotationAssignService.create(kind, input), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, input }: { id: number; input: RotationAssignInput }) => rotationAssignService.update(kind, id, input), onSuccess: refresh }),
    setActive: useMutation({ mutationFn: ({ ids, active }: { ids: number[]; active: boolean }) => rotationAssignService.setActive(kind, ids, active), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => rotationAssignService.remove(kind, ids), onSuccess: refresh }),
  };
}
