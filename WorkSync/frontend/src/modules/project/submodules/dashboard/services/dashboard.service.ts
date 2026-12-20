import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { ProjectDashboard } from '../types/dashboard.types';

export const projectDashboardService = {
  async get(): Promise<ProjectDashboard> { return (await httpClient.get<ProjectDashboard>(endpoints.project.dashboard)).data; },
};
