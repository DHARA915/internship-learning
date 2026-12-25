export type ClaimStatus = 'pending' | 'approved' | 'rejected' | 'canceled' | 'paid';
export interface ClaimPerson { id: number; name: string; badge_id: string | null; photo_url: string | null }
export interface ClaimItem { id: number; category_id: number; category_name: string; amount: number; expense_date: string; description: string | null; bill_url: string | null }
export interface ExpenseClaim {
  id: number; claim_no: string; employee: ClaimPerson; title: string; description: string | null; total_amount: number; currency: string; status: ClaimStatus;
  submitted_at: string; decided_by_name: string | null; decided_at: string | null; decision_reason: string | null;
  paid_by_name: string | null; paid_at: string | null; payment_reference: string | null; payment_note: string | null; items: ClaimItem[];
  /** What the viewer may do with it; the server decides. */
  can: { edit: boolean; delete: boolean; approve: boolean; reject: boolean; pay: boolean };
}
export interface ClaimParams { status?: string; search?: string; page: number; per_page: number }
export interface Paged<Row> { data: Row[]; total: number }