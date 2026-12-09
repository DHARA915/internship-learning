import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clockService, type ClockState } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** How often a running clock re-reads the server's time (the second-by-second count is done on the screen). */
const RESYNC_MS = 60_000;

/** The signed-in employee's clock. Only asked for when `enabled` (they hold the clock permission). */
export function useAttendanceClock(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.attendance.clock(),
    queryFn: clockService.state,
    enabled,
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => (query.state.data?.status === 'running' ? RESYNC_MS : false),
  });
}

/** Check in / check out: the answer is the new clock state, and every attendance list refreshes. */
export function useAttendanceClockMutations() {
  const queryClient = useQueryClient();
  const apply = (state: ClockState) => {
    queryClient.setQueryData(queryKeys.attendance.clock(), state);
    void queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all, predicate: (query) => query.queryKey[1] !== 'clock' });
  };
  return {
    checkIn: useMutation({ mutationFn: clockService.checkIn, onSuccess: apply }),
    checkOut: useMutation({ mutationFn: clockService.checkOut, onSuccess: apply }),
  };
}
