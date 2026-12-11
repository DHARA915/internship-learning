import type { LeaveMark } from '../../../shared/leaveMark';
/** Attendance → Attendances / My Attendances: the shapes the API returns (backend types/attendance/attendance.types.ts). */
export type AttendanceView = 'own' | 'team';
export type OvertimeStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type DayClockStatus = 'working' | 'closed' | 'auto_closed';

import type { DayCredit } from '../../../shared/attendance.format';

/** Why a day is Pending (the server's wording, so every screen says the same). */
export interface PendingReason { code: string; label: string }

/** The shift a day was worked under, with its hours in company time (HH:MM). */
export interface DayShift { id: number; name: string; start_time: string | null; end_time: string | null }

export interface AttendanceDay {
  id: number;
  /** Empty while the day is still running. */
  day_credit: DayCredit | null;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  /** Approved leave covering this day, if any. */
  leave: LeaveMark | null;
  attendance_date: string;
  shift: DayShift | null;
  check_in_time: string | null;
  check_out_time: string | null;
  worked_minutes: number;
  break_minutes: number;
  late_minutes: number;
  early_out_minutes: number;
  short_minutes: number;
  overtime_minutes: number;
  approved_overtime_minutes: number;
  ot_status: OvertimeStatus;
  clock_status: DayClockStatus;
  is_validated: boolean;
  source: string;
  notes: string | null;
  /** Why it is Pending: empty when Confirmed or still Working. */
  pending_reasons: PendingReason[];
  /** The time-correction or confirmation request waiting for this day. */
  open_request: { id: number; kind: 'attendance' | 'confirmation' } | null;
  /** The overtime request waiting for this day. */
  open_overtime: { id: number } | null;
  /** The day's latest overtime request, whatever its status. */
  overtime_request: { id: number; status: 'requested' | 'approved' | 'rejected' } | null;
  can: {
    edit: boolean; delete: boolean;
    /** The employee may ask about their own closed day. */
    request: boolean;
    /** The waiting confirmation / time change request for this day is theirs to decide. */
    review: boolean;
    /** The waiting overtime request for this day is theirs to decide. */
    review_overtime: boolean;
    /** The employee may apply for this day's overtime (from 30 minutes, nothing waiting or approved yet). */
    request_overtime: boolean;
    /** The employee may change / withdraw their own overtime request until it is approved. */
    edit_overtime: boolean; delete_overtime: boolean;
  };
}
export interface AttendanceList { data: AttendanceDay[]; total: number; page: number; per_page: number }

export interface AttendanceSession {
  id: number; check_in_at: string; check_out_at: string | null;
  check_in_date: string; check_in_time: string; check_out_date: string | null; check_out_time: string | null; source: string;
}

export interface AttendanceFilters {
  name_or_badge?: string; employee_id?: string; company_id?: string; department_id?: string; job_position_id?: string; shift_id?: string;
  work_type_id?: string; reporting_manager_id?: string; date_from?: string; date_to?: string; is_validated?: string; ot_status?: string; waiting?: string; flag?: string; day_credit?: string;
}
export interface AttendanceListParams extends AttendanceFilters { view: AttendanceView; page: number; per_page: number }

/** One check-in → check-out pair as the forms send it (company time zone). */
export interface SessionValues { check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string }
export interface CreateDayValues extends SessionValues { employee_id: number; attendance_date: string; notes?: string }
