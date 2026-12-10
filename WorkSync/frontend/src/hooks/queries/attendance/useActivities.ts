import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { clockService, type ActivityListParams } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** The Check-in / Check-out Log, paged; keeps the previous page on screen while the next loads. */
export const useActivities = (params: ActivityListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.attendance.activities(params), queryFn: () => clockService.activities(params), placeholderData: keepPreviousData, enabled });
