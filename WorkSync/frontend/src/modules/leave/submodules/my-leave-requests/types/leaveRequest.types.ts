export type LeaveRequestStatus = 'requested' | 'approved' | 'rejected' | 'cancelled';
export type Breakdown = 'full' | 'first_half' | 'second_half';

/** A leave request as the API returns it; `can` is what the viewer may do with it (the server decides). */
export interface LeaveRequest {
  id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; days: number; description: string;
  attachment_url: string | null; attachment_name: string | null; status: LeaveRequestStatus; decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string;
  employee: { id: number; name: string; badge_id: string | null; photo_url: string | null }; leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  can: { edit: boolean; cancel: boolean; delete: boolean };
}
/** What a request is, whoever looks at it (the columns and details are written once on this; `can` differs per list). */
export type LeaveRequestFacts = Omit<LeaveRequest, 'can'>;
export interface LeaveRequestPage { data: LeaveRequest[]; total: number; page: number; per_page: number }
export interface MyRequestParams { status?: string; leave_type_id?: string; date_from?: string; date_to?: string; page: number; per_page: number }
export interface LeaveRequestBody {
  leave_type_id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; description: string; remove_attachment?: boolean;
}
/** The live check under the form: the days the dates count, the days still free, and the first problem under each field. */
export interface LeavePreview { days: number; available_days: number | null; errors: Record<string, string> }
export interface PreviewParams { leave_type_id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; exclude_id?: number }
