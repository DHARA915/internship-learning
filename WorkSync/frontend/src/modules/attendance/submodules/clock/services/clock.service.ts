import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ActivityList, ActivityListParams, ClockState } from '../types/clock.types';

export const clockService = {
  async state(): Promise<ClockState> {
    const { data } = await httpClient.get<ClockState>(endpoints.attendance.clock);
    return data;
  },
  async checkIn(): Promise<ClockState> {
    const { data } = await httpClient.post<ClockState>(endpoints.attendance.checkIn);
    return data;
  },
  async checkOut(): Promise<ClockState> {
    const { data } = await httpClient.post<ClockState>(endpoints.attendance.checkOut);
    return data;
  },
  /** The Check-in / Check-out Log (one row per session). */
  async activities(params: ActivityListParams): Promise<ActivityList> {
    const { data } = await httpClient.get<ActivityList>(endpoints.attendance.activities + toQueryString({ ...params }));
    return data;
  },
};
