import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type {
  AdjustBalanceBody, AssignLeaveBody, CompanyLeave, CompanyLeaveBody, Holiday, HolidayBody, HolidayDetail, LeaveBalance, LeaveBalanceParams, LeaveBalancePage, LeaveLedgerEntry, LeaveType, LeaveTypeBody, LeaveTypeParams, RestrictedPeriod, RestrictedPeriodBody, YearParams,
} from './leave.types';

const api = endpoints.leave;

/** Leave → Leave Types. */
export const leaveTypeService = {
  async list(params: LeaveTypeParams): Promise<LeaveType[]> { return (await httpClient.get<{ data: LeaveType[] }>(api.leaveTypes + toQueryString({ ...params }))).data.data; },
  async create(body: LeaveTypeBody): Promise<LeaveType> { return (await httpClient.post<LeaveType>(api.leaveTypes, body)).data; },
  async update(id: number, body: LeaveTypeBody): Promise<LeaveType> { return (await httpClient.put<LeaveType>(api.leaveType(id), body)).data; },
  async setActive(id: number, isActive: boolean): Promise<LeaveType> { return (await httpClient.patch<LeaveType>(api.leaveTypeActive(id), { is_active: isActive })).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.leaveType(id)); },
};

/** Leave → Holidays. */
export const holidayService = {
  async list(params: YearParams): Promise<Holiday[]> { return (await httpClient.get<{ data: Holiday[] }>(api.holidays + toQueryString({ ...params }))).data.data; },
  async get(id: number): Promise<HolidayDetail> { return (await httpClient.get<HolidayDetail>(api.holiday(id))).data; },
  async create(body: HolidayBody): Promise<HolidayDetail> { return (await httpClient.post<HolidayDetail>(api.holidays, body)).data; },
  async update(id: number, body: HolidayBody): Promise<HolidayDetail> { return (await httpClient.put<HolidayDetail>(api.holiday(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.holiday(id)); },
};

/** Leave → Company Leaves (weekly offs). */
export const companyLeaveService = {
  async list(): Promise<CompanyLeave[]> { return (await httpClient.get<{ data: CompanyLeave[] }>(api.companyLeaves)).data.data; },
  async create(body: CompanyLeaveBody): Promise<CompanyLeave> { return (await httpClient.post<CompanyLeave>(api.companyLeaves, body)).data; },
  async update(id: number, body: CompanyLeaveBody): Promise<CompanyLeave> { return (await httpClient.put<CompanyLeave>(api.companyLeave(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.companyLeave(id)); },
};

/** Leave → Restricted Leave Periods. */
export const restrictedPeriodService = {
  async list(params: YearParams): Promise<RestrictedPeriod[]> { return (await httpClient.get<{ data: RestrictedPeriod[] }>(api.restrictedPeriods + toQueryString({ ...params }))).data.data; },
  async create(body: RestrictedPeriodBody): Promise<RestrictedPeriod> { return (await httpClient.post<RestrictedPeriod>(api.restrictedPeriods, body)).data; },
  async update(id: number, body: RestrictedPeriodBody): Promise<RestrictedPeriod> { return (await httpClient.put<RestrictedPeriod>(api.restrictedPeriod(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.restrictedPeriod(id)); },
};

/** Leave → Leave Balance (everyone) and Assigned Leave (HR). */
export const leaveBalanceService = {
  async list(params: LeaveBalanceParams): Promise<LeaveBalancePage> { return (await httpClient.get<LeaveBalancePage>(api.balances + toQueryString({ ...params }))).data; },
  async listAssigned(params: LeaveBalanceParams): Promise<LeaveBalancePage> { return (await httpClient.get<LeaveBalancePage>(api.assignedLeaves + toQueryString({ ...params }))).data; },
  async ledger(id: number): Promise<LeaveLedgerEntry[]> { return (await httpClient.get<{ data: LeaveLedgerEntry[] }>(api.balanceLedger(id))).data.data; },
  async assign(body: AssignLeaveBody): Promise<{ created: number }> { return (await httpClient.post<{ created: number }>(api.assignedLeaves, body)).data; },
  async adjust(id: number, body: AdjustBalanceBody): Promise<LeaveBalance> { return (await httpClient.put<LeaveBalance>(api.assignedLeave(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.assignedLeave(id)); },
};
