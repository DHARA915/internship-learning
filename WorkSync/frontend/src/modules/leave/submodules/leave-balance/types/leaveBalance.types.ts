/** One balance: an employee's days of one leave type. `can` says what the viewer may do with it (the server decides). */
export interface LeaveBalance {
  id: number; employee: { id: number; name: string; badge_id: string | null; photo_url: string | null }; leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  assigned_days: number; carryforward_days: number; used_days: number; total_days: number; available_days: number; assigned_date: string; carryforward_expires_on: string | null; can: { edit: boolean; delete: boolean };
}
export interface LeaveBalancePage { data: LeaveBalance[]; total: number; page: number; per_page: number }
export interface LeaveBalanceParams { view?: 'own' | 'team'; employee_id?: number; name_or_badge?: string; leave_type_id?: string; page: number; per_page: number }
export interface LeaveLedgerEntry { id: number; change_days: number; reason: string; balance_after: number; note: string | null; actor_name: string | null; created_at: string }
