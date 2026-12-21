import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { MainDashboard } from '../types/mainDashboard.types';

/** /api/main-dashboard */
export const mainDashboardService = {
  get: async () => (await httpClient.get<MainDashboard>(endpoints.mainDashboard)).data,
};
