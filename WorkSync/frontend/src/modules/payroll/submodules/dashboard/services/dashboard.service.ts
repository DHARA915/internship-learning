import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { PayrollDashboard, PayrollDashboardView } from '../types/dashboard.types';

export const payrollDashboardService = {
  async get(view: PayrollDashboardView, month: string): Promise<PayrollDashboard> {
    return (await httpClient.get<PayrollDashboard>(endpoints.payroll.dashboard, { params: { view, ...(month ? { month } : {}) } })).data;
  },
};
