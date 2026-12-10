import { useQuery } from '@tanstack/react-query';
import { attendanceDashboardService } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** The Attendance dashboard for `view` (own numbers, or the team's for managers / HR). */
export const useAttendanceDashboard = (view: 'own' | 'team') =>
  useQuery({ queryKey: queryKeys.attendance.dashboard(view), queryFn: () => attendanceDashboardService.get(view), refetchOnWindowFocus: 'always' });
