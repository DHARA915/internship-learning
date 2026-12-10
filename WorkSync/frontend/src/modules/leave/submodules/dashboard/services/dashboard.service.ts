import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { LeaveDashboard } from '../types/dashboard.types';

export const leaveDashboardService = {
  async get(view: 'own' | 'team'): Promise<LeaveDashboard> {
    const { data } = await httpClient.get<LeaveDashboard>(endpoints.leave.dashboard, { params: { view } });
    return data;
  },
};
