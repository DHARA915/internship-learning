import { useQuery } from '@tanstack/react-query';
import { assetDashboardService } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** The Assets dashboard for `view` (my own assets, or my team's / everyone's for managers and HR). */
export const useAssetDashboard = (view: 'own' | 'team') =>
  useQuery({ queryKey: queryKeys.assets.dashboard(view), queryFn: () => assetDashboardService.get(view), refetchOnWindowFocus: 'always' });
