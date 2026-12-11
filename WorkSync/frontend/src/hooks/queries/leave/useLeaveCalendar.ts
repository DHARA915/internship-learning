import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { leaveCalendarService } from '@/modules/leave';
import type { LeaveCalendarParams } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** One month of leave; keeps the previous month on screen while the next loads. `enabled` false = the view is not allowed. */
export const useLeaveCalendar = (params: LeaveCalendarParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.calendar(params), queryFn: () => leaveCalendarService.month(params), placeholderData: keepPreviousData, enabled });

/** Who is on leave on one day. Only asked for when a day is opened. */
export const useLeaveCalendarDay = (date: string | null, params: Omit<LeaveCalendarParams, 'month'>) =>
  useQuery({ queryKey: queryKeys.leave.calendarDay({ date, ...params }), queryFn: () => leaveCalendarService.day(date!, params), enabled: !!date });
