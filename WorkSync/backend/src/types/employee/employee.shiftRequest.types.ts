export type ShiftRequestStatus = 'requested' | 'approved' | 'canceled';
export type PartnerResponse = 'pending' | 'available' | 'not_available';

export interface ShiftRequestPerson {
  id: number;
  name: string;
  badge_id: string | null;
  photo_url: string | null;
  is_active: boolean;
  department: string | null;
  job_position: string | null;
}

/** What the viewer may do with one row (computed on the server; the UI only mirrors it). */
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
  partner_previous_shift_id: number | null;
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
  can?: ShiftRequestCan;
}

/** The signed-in employee's shift today; `till` / `back_to` when a temporary change (or swap) is running. */
export interface MyShift { shift_name: string | null; till: string | null; back_to: string | null }

export interface ShiftRequestComment { id: number; comment: string; user_name: string | null; created_at: string; mine: boolean }
