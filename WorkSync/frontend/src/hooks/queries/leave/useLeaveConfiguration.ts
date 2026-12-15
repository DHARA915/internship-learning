import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { companyLeaveService, holidayService, leaveTypeService, restrictedPeriodService } from '@/modules/leave';
import type { CompanyLeaveBody, HolidayBody, LeaveTypeBody, LeaveTypeParams, RestrictedPeriodBody, YearParams } from '@/modules/leave';
import { queryKeys } from '../queryKeys';

/** After any change the lists (and the leave types the other forms offer) are read again. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
}

export const useLeaveTypes = (params: LeaveTypeParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.leaveTypes(params), queryFn: () => leaveTypeService.list(params), enabled });

export const useLeaveTypeUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.leaveTypeUsage(id ?? 0), queryFn: () => leaveTypeService.usage(id!), enabled: id !== null });

export function useLeaveTypeMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: LeaveTypeBody) => leaveTypeService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: LeaveTypeBody }) => leaveTypeService.update(input.id, input.body), onSuccess: refresh }),
    setActive: useMutation({ mutationFn: (input: { id: number; isActive: boolean }) => leaveTypeService.setActive(input.id, input.isActive), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => leaveTypeService.remove(id), onSuccess: refresh }),
  };
}

export const useHolidays = (params: YearParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.holidays(params), queryFn: () => holidayService.list(params), enabled });

/** One holiday with its audience (to edit it). */
export const useHoliday = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.holiday(id ?? 0), queryFn: () => holidayService.get(id!), enabled: id !== null });

/** What deleting this holiday would affect (the delete-confirmation dialog). */
export const useHolidayUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.holidayUsage(id ?? 0), queryFn: () => holidayService.usage(id!), enabled: id !== null });

export function useHolidayMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: HolidayBody) => holidayService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: HolidayBody }) => holidayService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => holidayService.remove(id), onSuccess: refresh }),
  };
}

export const useCompanyLeaves = (enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.companyLeaves(), queryFn: () => companyLeaveService.list(), enabled });

export function useCompanyLeaveMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: CompanyLeaveBody) => companyLeaveService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: CompanyLeaveBody }) => companyLeaveService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => companyLeaveService.remove(id), onSuccess: refresh }),
  };
}

export const useRestrictedPeriods = (params: YearParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.leave.restrictedPeriods(params), queryFn: () => restrictedPeriodService.list(params), enabled });

/** What deleting this restricted period would affect (the delete-confirmation dialog). */
export const useRestrictedPeriodUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.leave.restrictedPeriodUsage(id ?? 0), queryFn: () => restrictedPeriodService.usage(id!), enabled: id !== null });

export function useRestrictedPeriodMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: RestrictedPeriodBody) => restrictedPeriodService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: RestrictedPeriodBody }) => restrictedPeriodService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => restrictedPeriodService.remove(id), onSuccess: refresh }),
  };
}
