import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shiftRosterService, type ShiftRosterEntryInput, type ShiftRosterParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useShiftRoster = (params: ShiftRosterParams) =>
  useQuery({ queryKey: queryKeys.shiftRoster.list(params), queryFn: () => shiftRosterService.list(params), placeholderData: keepPreviousData });

export const useShiftRosterOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.shiftRoster.options(), queryFn: shiftRosterService.options, enabled, staleTime: 30_000 });

export function useShiftRosterMutations() {
  const queryClient = useQueryClient();
  return { edit: useMutation({ mutationFn: (input: ShiftRosterEntryInput) => shiftRosterService.edit(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.shiftRoster.all }) }) };
}
