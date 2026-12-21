import type { AssetPerson, ReturnCondition } from '../../request-allocation/types/requestAllocation.types';

/** One hand-over: which unit an employee held, from when to when, and the condition it came back in. */
export interface AssetHistoryRow {
  id: number; asset_id: number; asset_name: string; category_name: string; serial_no: string; employee: AssetPerson;
  assigned_at: string; returned_at: string | null; return_condition: ReturnCondition | null;
}
export interface AssetHistoryPage { data: AssetHistoryRow[]; total: number; page: number; per_page: number }
export interface AssetHistoryParams { status?: string; condition?: string; assigned_from?: string; assigned_to?: string; employee_id?: number; search?: string; page: number; per_page: number }
