import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { LeaveBalancePage, LeaveBalanceParams, LeaveLedgerEntry } from '../types/leaveBalance.types';

const api = endpoints.leave;

/** Leave → Leave Balance (everyone's own, a manager's team, HR's everyone): the balances and the history of one. Assigned Leave reads the history here too. */
export const leaveBalanceService = {
  async list(params: LeaveBalanceParams): Promise<LeaveBalancePage> { return (await httpClient.get<LeaveBalancePage>(api.balances + toQueryString({ ...params }))).data; },
  async ledger(id: number): Promise<LeaveLedgerEntry[]> { return (await httpClient.get<{ data: LeaveLedgerEntry[] }>(api.balanceLedger(id))).data.data; },
};
