import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { timesheetService } from '@/modules/project';
import type { TimesheetCreateBody, TimesheetParams, TimesheetUpdateBody } from '@/modules/project';
import { queryKeys } from '../queryKeys';

/** The timesheet entries, paged and filtered (own scope = the entries an employee logged themselves). */
export const useTimesheets = (params: TimesheetParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.project.timesheets(params), queryFn: () => timesheetService.list(params), placeholderData: keepPreviousData, enabled });

export const useTimesheet = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.timesheet(id ?? 0), queryFn: () => timesheetService.get(id!), enabled: id !== null });

/** What deleting this entry would affect, for the delete-confirmation dialog. */
export const useTimesheetUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.timesheetUsage(id ?? 0), queryFn: () => timesheetService.usage(id!), enabled: id !== null });

/** After any change every Timesheets screen reloads (the module's `project` live topic). */
export function useTimesheetMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.project.all });
  return {
    create: useMutation({ mutationFn: (body: TimesheetCreateBody) => timesheetService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: TimesheetUpdateBody }) => timesheetService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => timesheetService.remove(id), onSuccess: refresh }),
  };
}
