import type { ShiftRequestPerson } from './employee.shiftRequest.types.js';

export type WorkTypeRequestStatus = 'requested' | 'approved' | 'canceled';
export type WorkTypeRequestPerson = ShiftRequestPerson;

/** What the viewer may do with one row (computed on the server; the UI only mirrors it). */
export interface WorkTypeRequestCan { approve: boolean; reject: boolean; edit: boolean; delete: boolean; comment: boolean }

export interface WorkTypeRequest {
  id: number;
  employee: WorkTypeRequestPerson;
  work_type_id: number;
  work_type_name: string;
  previous_work_type_id: number | null;
  previous_work_type_name: string | null;
  requested_date: string;
  requested_till: string | null;
  is_permanent: boolean;
  description: string;
  status: WorkTypeRequestStatus;
  /** Closed by the hourly job because nobody decided it in time. */
  expired: boolean;
  applied: boolean;
  reverted: boolean;
  decided_by_name: string | null;
  decided_at: string | null;
  created_by_name: string | null;
  created_at: string;
  latest_comment: string | null;
  comment_count: number;
  can?: WorkTypeRequestCan;
}

/** The employee's work type now; during a temporary change, its end date and the work type after it. */
export interface MyWorkType { work_type_name: string | null; till: string | null; back_to: string | null }

export interface WorkTypeRequestComment { id: number; comment: string; user_name: string | null; created_at: string; mine: boolean }
