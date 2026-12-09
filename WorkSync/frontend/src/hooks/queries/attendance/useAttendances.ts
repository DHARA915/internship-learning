import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceService, type AttendanceListParams, type CreateDayValues, type SessionValues } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** Attendances / My Attendances, paged; keeps the previous page on screen while the next loads. `enabled` false = the tab is not allowed. */
export const useAttendances = (params: AttendanceListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.attendance.days(params), queryFn: () => attendanceService.list(params), placeholderData: keepPreviousData, enabled });

/** One day with its sessions and requests. */
export const useAttendanceDay = (id: number | undefined) =>
  useQuery({ queryKey: queryKeys.attendance.day(id ?? 0), queryFn: () => attendanceService.get(id!), enabled: !!id });

/** Validate, edit a session, add a day, delete: every attendance list, dashboard and request refreshes. */
export function useAttendanceMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
  return {
    validate: useMutation({ mutationFn: (input: { ids: number[]; validated: boolean }) => attendanceService.validate(input.ids, input.validated), onSuccess: refresh }),
    editSession: useMutation({ mutationFn: (input: { id: number; sessionId: number; values: SessionValues }) => attendanceService.editSession(input.id, input.sessionId, input.values), onSuccess: refresh }),
    create: useMutation({ mutationFn: (values: CreateDayValues) => attendanceService.create(values), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => attendanceService.remove(id), onSuccess: refresh }),
  };
}
