export type RequestStatus = 'requested' | 'approved' | 'rejected';
export type ReturnCondition = 'healthy' | 'minor' | 'major' | 'lost';

export interface AssetPerson { id: number; name: string; badge_id: string | null; photo_url: string | null }
/** The unit an approved request gave the employee. */
export interface AllocationInfo { id: number; serial_no: string; asset_name: string; assigned_at: string; image_url: string | null; returned_at: string | null }
/** The latest return the employee made of that unit. */
export interface ReturnInfo {
  id: number; return_condition: ReturnCondition; return_date: string; note: string | null; image_url: string | null; status: RequestStatus;
  decision_reason: string | null; decided_by_name: string | null; decided_at: string | null; created_at: string;
}

/** One of the signed-in employee's own requests; `can` is what the viewer may do with it (the server decides). */
export interface MyAsset {
  id: number; category_id: number; category_name: string; description: string; status: RequestStatus; decided_by_name: string | null; decided_at: string | null;
  decision_reason: string | null; created_at: string; allocation: AllocationInfo | null; return: ReturnInfo | null;
  can: { edit: boolean; delete: boolean; return: boolean; edit_return: boolean; delete_return: boolean };
}

/** A request in the approver's list. */
export interface AssetRequest {
  id: number; employee: AssetPerson; category_id: number; category_name: string; available: number; description: string; status: RequestStatus;
  decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string; allocation: AllocationInfo | null;
  can: { approve: boolean; reject: boolean };
}

/** A return in the approver's list: the request status (Pending / Approved / Rejected) and the condition the employee reported. */
export interface AssetReturn {
  id: number; allocation_id: number; employee: AssetPerson; asset_name: string; serial_no: string; assigned_at: string; return_condition: ReturnCondition; return_date: string;
  note: string | null; image_url: string | null; status: RequestStatus; decision_reason: string | null; decided_by_name: string | null; decided_at: string | null; created_at: string;
  can: { approve: boolean; reject: boolean };
}

/** An asset HR can give, with how many of its units are available. */
export interface AssetChoice { id: number; name: string; category_id: number; category_name: string; available: number }
/** A kind of asset the employee can ask for: a category that still has an available unit. */
export interface CategoryChoice { id: number; name: string; available: number }
export interface UnitChoice { id: number; asset_id: number; serial_no: string; status: string }

export interface Paged<T> { data: T[]; total: number; page: number; per_page: number }
export interface MyAssetParams { status?: string; return?: string; search?: string; page: number; per_page: number }
export interface RequestParams { status?: string; search?: string; page: number; per_page: number }
export interface ReturnParams { status?: string; condition?: string; search?: string; page: number; per_page: number }

export interface RequestBody { category_id: number; description: string }
export interface ReturnBody { return_condition: ReturnCondition; return_date: string; note: string; remove_image?: boolean }
export interface ApproveBody { asset_id: number; asset_item_id: number }
