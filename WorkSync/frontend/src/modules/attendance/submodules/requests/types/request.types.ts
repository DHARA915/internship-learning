/** Attendance → Attendance Requests (corrections and overtime): the shapes the API returns. */
export type RequestKind = 'attendance' | 'overtime';
export type RequestStatus = 'requested' | 'approved' | 'rejected';
export type RequestView = 'own' | 'team';

export interface AttendanceRequest {
  id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  kind: RequestKind;
  attendance_date: string;
  shift: string | null;
  activity_id: number | null;
  check_in_date: string | null; check_in_time: string | null; check_out_date: string | null; check_out_time: string | null;
  overtime_minutes: number;
  worked_minutes: number | null;
  day_overtime_minutes: number | null;
  description: string;
  status: RequestStatus;
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  created_at: string;
  can: { edit: boolean; delete: boolean; approve: boolean; reject: boolean };
}
export interface RequestList { data: AttendanceRequest[]; total: number; page: number; per_page: number; counts: { requested: number } }

export interface RequestFilters {
  name_or_badge?: string; employee_id?: string; company_id?: string; department_id?: string; job_position_id?: string; shift_id?: string;
  work_type_id?: string; reporting_manager_id?: string; date_from?: string; date_to?: string; kind?: string; status?: string;
}
export interface RequestListParams extends RequestFilters { view: RequestView; page: number; per_page: number }

/** What the request form sends; the server checks it against the real day. */
export type RequestBody =
  | { kind: 'attendance'; attendance_date: string; activity_id?: number | null; check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string; description: string }
  | { kind: 'overtime'; attendance_date: string; overtime_minutes: number; description: string };

export interface BulkResult { done: number; skipped: { id: number; reason: string }[] }
