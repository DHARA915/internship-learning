import { api } from '@/api/client';
import type { Dashboard, RangeDays } from '../types';

/** The viewer's time zone, so "per day" means their calendar days. */
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Backend: /api/admin/dashboard (admin only) */
export const dashboardApi = {
  async get(days: RangeDays): Promise<Dashboard> {
    const { data } = await api.get<{ dashboard: Dashboard }>('/admin/dashboard', { params: { days, tz: timeZone() } });
    return data.dashboard;
  },
};
