import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api/dashboard.api';
import type { RangeDays } from '../types';

/**
 * Dashboard figures for the chosen range. Under the ['bookings'] key, so it refreshes whenever bookings
 * change in this browser. While a new range loads the previous figures stay on screen (dimmed), no flash.
 */
export const useDashboard = (days: RangeDays) =>
  useQuery({
    queryKey: ['bookings', 'dashboard', days],
    queryFn: () => dashboardApi.get(days),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
