import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { disciplinaryService, type DisciplinaryInput, type DisciplinaryListParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useDisciplinaryActions = (params: DisciplinaryListParams) =>
  useQuery({ queryKey: queryKeys.disciplinaryActions.list(params), queryFn: () => disciplinaryService.list(params), placeholderData: keepPreviousData });

/** Action types for the list filter (anyone who can see the tab). */
export const useDisciplinaryActionTypes = () =>
  useQuery({ queryKey: queryKeys.disciplinaryActions.actionTypes(), queryFn: disciplinaryService.actionTypes, staleTime: 5 * 60_000 });

/** Form data (action types, employees the user may pick); fetched only while the form is open. */
export const useDisciplinaryOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.disciplinaryActions.options(), queryFn: disciplinaryService.options, enabled, staleTime: 60_000 });

/** Loads the form data again after an action type was added from inside the form. */
export function useRefreshDisciplinaryOptions() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.disciplinaryActions.options() });
}

/** What deleting these disciplinary actions would affect (the delete-confirmation dialog). Empty `ids` asks for nothing. */
export const useDisciplinaryActionUsage = (ids: number[]) =>
  useQuery({ queryKey: queryKeys.disciplinaryActions.usage(ids), queryFn: () => disciplinaryService.usage(ids), enabled: ids.length > 0 });

/** Every change refreshes the list (and the form data, which lists action types). */
export function useDisciplinaryMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.disciplinaryActions.all });
  return {
    save: useMutation({
      mutationFn: ({ id, input, file }: { id?: number; input: DisciplinaryInput; file?: File | null }) =>
        id ? disciplinaryService.update(id, input, file) : disciplinaryService.create(input, file),
      onSuccess: refresh,
    }),
    removeEmployee: useMutation({ mutationFn: ({ id, employeeId }: { id: number; employeeId: number }) => disciplinaryService.removeEmployee(id, employeeId), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (ids: number[]) => disciplinaryService.remove(ids), onSuccess: refresh }),
  };
}
