import { useQuery } from '@tanstack/react-query';
import { projectDashboardService } from '@/modules/project';
import { queryKeys } from '../queryKeys';

/** Project → Dashboard: active projects, tasks, hours logged and the lists below (company-wide, HR only). */
export const useProjectDashboard = () =>
  useQuery({ queryKey: queryKeys.project.dashboard(), queryFn: () => projectDashboardService.get(), refetchOnWindowFocus: 'always' });
