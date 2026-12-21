import { useQuery } from '@tanstack/react-query';
import { mainDashboardService } from '@/modules/dashboard';
import { queryKeys } from '../queryKeys';

/** The top-level Dashboard every role lands on (company, team or personal, decided by the server). */
export const useMainDashboard = () =>
  useQuery({ queryKey: queryKeys.mainDashboard.all, queryFn: mainDashboardService.get, staleTime: 30_000 });
