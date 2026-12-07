import type { ShiftRequestPerson } from './shiftRequest.types';

export type WorkTypeRequestStatus = 'requested' | 'approved' | 'canceled';
export type WorkTypeRequestSortKey = 'employee' | 'requested_date' | 'requested_till' | 'created';
/** Own requests, or (approvers) the team's to decide. */
export type WorkTypeRequestView = 'mine' | 'team';

/** What the signed-in user may do with the row (decided by the server). */
export interface WorkTypeRequestCan { approve: boolean; reject: boolean; edit: boolean; delete: boolean; comment: boolean }

export interface WorkTypeRequest {
  id: number;
  employee: ShiftRequestPerson;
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
  can: WorkTypeRequestCan;
}

/** The signed-in employee's work type; during a temporary change, its end date and the work type after it. */
export interface MyWorkType { work_type_name: string | null; till: string | null; back_to: string | null }

export interface WorkTypeRequestComment { id: number; comment: string; user_name: string | null; created_at: string; mine: boolean }

export interface WorkTypeRequestListParams {
  view?: WorkTypeRequestView;
  search?: string;
  status?: string;
  sort?: WorkTypeRequestSortKey;
  order?: 'asc' | 'desc';
  [filter: string]: string | undefined;
}

export interface WorkTypeRequestInput {
  employee_id: number;
  work_type_id: number;
  requested_date: string;
  requested_till: string | null;
  is_permanent: boolean;
  description: string;
}

export interface WorkTypeRequestOptions {
  /** Employees the user may create requests for, with their current work type. */
  employees: { id: number; name: string; badge_id: string | null; photo_url: string | null; work_type_id: number | null }[];
  workTypes: { id: number; name: string }[];
}
