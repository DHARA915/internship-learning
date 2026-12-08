import { useQuery } from '@tanstack/react-query';
import { employeeDashboardService } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

/** The dashboard for the signed-in user (company, team or personal, decided by the server). Refreshed when requests change. */
export const useEmployeeDashboard = () =>
  useQuery({ queryKey: queryKeys.employeeDashboard.all, queryFn: employeeDashboardService.get, staleTime: 30_000 });
