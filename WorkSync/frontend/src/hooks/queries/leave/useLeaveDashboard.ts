import { useQuery } from '@tanstack/react-query';
import { leaveDashboardService } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** The Leave dashboard for `view` (my own leave, or my team's / everyone's for managers and HR). */
export const useLeaveDashboard = (view: 'own' | 'team') =>
  useQuery({ queryKey: queryKeys.leave.dashboard(view), queryFn: () => leaveDashboardService.get(view), refetchOnWindowFocus: 'always' });
