import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceRequestService, type RequestBody, type RequestListParams } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** Attendance Requests (My Requests / Requests to decide), paged. `enabled` false = the tab is not allowed. */
export const useAttendanceRequests = (params: RequestListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.attendance.requests(params), queryFn: () => attendanceRequestService.list(params), placeholderData: keepPreviousData, enabled });

/** One request (opened from a day's row). */
export const useAttendanceRequest = (id: number | null) =>
  useQuery({ queryKey: [...queryKeys.attendance.all, 'request', id], queryFn: () => attendanceRequestService.get(id!), enabled: id !== null });

/** The shift the signed-in employee works on a date (for the request forms). Off until a date is picked. */
export const useShiftOn = (date: string, enabled = true) =>
  useQuery({ queryKey: [...queryKeys.attendance.all, 'shift-on', date], queryFn: () => attendanceRequestService.shiftOn(date), enabled: enabled && !!date });

/** Raise, change, delete, decide: a decision also changes the day, so every attendance list refreshes. */
export function useAttendanceRequestMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
  return {
    create: useMutation({ mutationFn: (body: RequestBody) => attendanceRequestService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: RequestBody }) => attendanceRequestService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => attendanceRequestService.remove(id), onSuccess: refresh }),
    decide: useMutation({ mutationFn: (input: { id: number; decision: 'approve' | 'reject'; reason?: string }) => attendanceRequestService.decide(input.id, input.decision, input.reason), onSuccess: refresh }),
    bulk: useMutation({ mutationFn: (input: { decision: 'approve' | 'reject'; ids: number[]; reason?: string }) => attendanceRequestService.bulk(input.decision, input.ids, input.reason), onSuccess: refresh }),
  };
}
