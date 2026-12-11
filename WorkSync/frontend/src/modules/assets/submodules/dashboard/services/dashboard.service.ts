import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { AssetDashboard } from '../types/dashboard.types';

export const assetDashboardService = {
  async get(view: 'own' | 'team'): Promise<AssetDashboard> { return (await httpClient.get<AssetDashboard>(endpoints.assets.dashboard, { params: { view } })).data; },
};
