import type { LeaveRequest } from '../../my-leave-requests/types/leaveRequest.types';

/** A request as the approver sees it: `can` is what this viewer may do with it (the server decides). */
export type LeaveApproval = Omit<LeaveRequest, 'can'> & { can: { approve: boolean; reject: boolean; cancel: boolean } };
export interface LeaveApprovalPage { data: LeaveApproval[]; total: number; page: number; per_page: number }
/** One request with what a decision needs: the employee's balance of this type and who else is off meanwhile. */
export interface LeaveApprovalDetail extends LeaveApproval {
  balance: { total_days: number; used_days: number; available_days: number; waiting_days: number } | null;
  on_leave_too: string[];
  /** The rule of the leave type this waiting request no longer follows (the type was edited after it was made), else null. */
  policy_problem: string | null;
}
export interface ApprovalParams { status?: string; leave_type_id?: string; employee_id?: number; name_or_badge?: string; date_from?: string; date_to?: string; page: number; per_page: number }
export interface BulkDecisionResult { done: number; skipped: { id: number; reason: string }[] }
