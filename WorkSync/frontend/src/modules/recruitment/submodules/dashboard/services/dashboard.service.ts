import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { RecruitmentDashboard } from '../types/dashboard.types';

export const recruitmentDashboardService = {
  async get(): Promise<RecruitmentDashboard> { return (await httpClient.get<RecruitmentDashboard>(endpoints.recruitment.dashboard)).data; },
};
