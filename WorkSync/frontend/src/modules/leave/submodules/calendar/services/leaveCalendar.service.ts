import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { LeaveCalendarDayDetail, LeaveCalendarMonth, LeaveCalendarParams } from '../types/leaveCalendar.types';

/** Leave → Calendar. */
export const leaveCalendarService = {
  async month(params: LeaveCalendarParams): Promise<LeaveCalendarMonth> {
    const { data } = await httpClient.get<LeaveCalendarMonth>(endpoints.leave.calendar + toQueryString({ ...params }));
    return data;
  },
  async day(date: string, params: Omit<LeaveCalendarParams, 'month'>): Promise<LeaveCalendarDayDetail> {
    const { data } = await httpClient.get<LeaveCalendarDayDetail>(endpoints.leave.calendarDay + toQueryString({ ...params, date }));
    return data;
  },
};
