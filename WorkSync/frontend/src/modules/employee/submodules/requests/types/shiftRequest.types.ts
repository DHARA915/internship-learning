export type ShiftRequestStatus = 'requested' | 'approved' | 'canceled';
export type PartnerResponse = 'pending' | 'available' | 'not_available';
/** Shift Requests (`requests`) or Shift Allocations — swap requests (`allocations`). */
export type ShiftRequestTabKind = 'requests' | 'allocations';
export type ShiftRequestSortKey = 'employee' | 'requested_date' | 'requested_till' | 'created';

export interface ShiftRequestPerson {
  id: number;
  name: string;
  badge_id: string | null;
  photo_url: string | null;
  /** False once the employee is archived. */
  is_active: boolean;
  department: string | null;
  job_position: string | null;
}

/** What the signed-in user may do with the row (decided by the server). */
export interface ShiftRequestCan { approve: boolean; reject: boolean; edit: boolean; delete: boolean; respond: boolean; comment: boolean }

export interface ShiftRequest {
  id: number;
  employee: ShiftRequestPerson;
  shift_id: number;
  shift_name: string;
  previous_shift_id: number | null;
  previous_shift_name: string | null;
  requested_date: string;
  requested_till: string | null;
  is_permanent: boolean;
  reallocate: ShiftRequestPerson | null;
  partner_response: PartnerResponse | null;
  description: string;
  status: ShiftRequestStatus;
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
  can: ShiftRequestCan;
}

/** The signed-in employee's shift; `till` / `back_to` while a temporary change or swap is running. */
export interface MyShift { shift_name: string | null; till: string | null; back_to: string | null }

export interface ShiftRequestComment { id: number; comment: string; user_name: string | null; created_at: string; mine: boolean }

export type ShiftRequestView = 'mine' | 'received' | 'team';

export interface ShiftRequestListParams {
  tab: ShiftRequestTabKind;
  /** Own requests, swaps received (allocations) or the team's (approvers). */
  view?: ShiftRequestView;
  search?: string;
  status?: string;
  sort?: ShiftRequestSortKey;
  order?: 'asc' | 'desc';
  [filter: string]: string | undefined;
}

export interface ShiftRequestInput {
  employee_id: number;
  shift_id: number;
  requested_date: string;
  requested_till: string | null;
  is_permanent: boolean;
  reallocate_to: number | null;
  description: string;
}

export interface ShiftRequestOptionEmployee { id: number; name: string; badge_id: string | null; photo_url: string | null; shift_id: number | null; reporting_manager_id?: number | null }
export interface ShiftRequestOptions {
  /** Employees the user may create requests for. */
  employees: ShiftRequestOptionEmployee[];
  /** Active employees with a shift and a reporting manager (swap partners: same manager as the requester). */
  partners: ShiftRequestOptionEmployee[];
  shifts: { id: number; name: string }[];
}
