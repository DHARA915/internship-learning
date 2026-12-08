import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { EmployeeDashboard } from '../types/dashboard.types';

/** /api/employee-dashboard */
export const employeeDashboardService = {
  get: async () => (await httpClient.get<EmployeeDashboard>(endpoints.employeeDashboard)).data,
};
