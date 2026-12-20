import { useQuery } from '@tanstack/react-query';
import { projectDashboardService } from '@/modules/project';
import { queryKeys } from '../queryKeys';

/** Project → Dashboard: my own work, or (a project manager, HR) my team's / everyone's. */
export const useProjectDashboard = (view: 'own' | 'team') =>
  useQuery({ queryKey: queryKeys.project.dashboard(view), queryFn: () => projectDashboardService.get(view), refetchOnWindowFocus: 'always' });
