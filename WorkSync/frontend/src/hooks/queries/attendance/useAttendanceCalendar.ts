import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { calendarService, type CalendarParams } from '@/modules/attendance';
import { queryKeys } from '../queryKeys';

/** One month of Confirmed days; keeps the previous month on screen while the next loads. `enabled` false = the view is not allowed. */
export const useAttendanceCalendar = (params: CalendarParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.attendance.calendar(params), queryFn: () => calendarService.month(params), placeholderData: keepPreviousData, enabled });

/** Who worked (and was Confirmed) on one day. Only asked for when a day is opened. */
export const useAttendanceCalendarDay = (date: string | null, params: Omit<CalendarParams, 'month'>) =>
  useQuery({ queryKey: queryKeys.attendance.calendarDay({ date, ...params }), queryFn: () => calendarService.day(date!, params), enabled: !!date });
