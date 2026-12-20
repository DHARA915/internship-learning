import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ProjectDashboard } from '../types/dashboard.types';

export const projectDashboardService = {
  async get(view: 'own' | 'team'): Promise<ProjectDashboard> { return (await httpClient.get<ProjectDashboard>(endpoints.project.dashboard + toQueryString({ view }))).data; },
};
