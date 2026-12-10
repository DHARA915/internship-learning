import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { CalendarDayDetail, CalendarMonth, CalendarParams } from '../types/calendar.types';

export const calendarService = {
  async month(params: CalendarParams): Promise<CalendarMonth> {
    const { data } = await httpClient.get<CalendarMonth>(endpoints.attendance.calendar + toQueryString({ ...params }));
    return data;
  },
  async day(date: string, params: Omit<CalendarParams, 'month'>): Promise<CalendarDayDetail> {
    const { data } = await httpClient.get<CalendarDayDetail>(endpoints.attendance.calendarDay + toQueryString({ ...params, date }));
    return data;
  },
};
