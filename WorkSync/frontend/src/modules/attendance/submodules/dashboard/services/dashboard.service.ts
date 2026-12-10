import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { AttendanceDashboard } from '../types/dashboard.types';

export const attendanceDashboardService = {
  async get(view: 'own' | 'team'): Promise<AttendanceDashboard> {
    const { data } = await httpClient.get<AttendanceDashboard>(endpoints.attendance.dashboard, { params: { view } });
    return data;
  },
};
