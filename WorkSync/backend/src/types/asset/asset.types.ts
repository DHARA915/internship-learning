/** Assets → Asset Categories: the kinds of asset. */
export interface AssetCategory {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  /** How many assets use this category. */
  asset_count: number;
}

/** Assets → Asset Batches: a purchase lot that assets are grouped under. */
export interface AssetBatch {
  id: number;
  batch_number: string;
  description: string | null;
  created_at: string;
  /** How many assets use this batch, and how many items those assets hold. */
  asset_count: number;
  item_count: number;
}

export type AssetItemStatus = 'available' | 'allocated' | 'damaged' | 'lost';
export type AssetStatus = 'available' | 'not_available';

/** One row of the Assets list and the header of the details window. Status, counts and `expired` are worked out, never stored. */
export interface Asset {
  id: number;
  name: string;
  serial_start: string;
  purchase_date: string;
  cost_per_item: number;
  category_id: number;
  category_name: string;
  batch_id: number;
  batch_number: string;
  warranty_expiry: string | null;
  expired: boolean;
  description: string | null;
  created_at: string;
  total: number;
  allocated: number;
  available: number;
  status: AssetStatus;
}

export interface AssetLifecycleStep { key: 'purchased' | 'items' | 'warranty'; label: string; date: string; state: 'done' | 'ok' | 'expired' }

export interface AssetDetail extends Asset { lifecycle: AssetLifecycleStep[] }

export interface AssetItem { id: number; asset_id: number; serial_no: string; status: AssetItemStatus; created_at: string }

export interface AssetPreview { first: string | null; last: string | null; count: number; clashes: { serial_no: string; asset_name: string }[] }

export type AssetRequestStatus = 'requested' | 'approved' | 'rejected';
export type ReturnCondition = 'healthy' | 'minor' | 'major' | 'lost';

export interface AssetPerson { id: number; name: string; badge_id: string | null; photo_url: string | null }

/** The unit an approved request gave the employee. */
export interface AssetAllocationInfo { id: number; serial_no: string; asset_name: string; assigned_at: string; image_url: string | null; returned_at: string | null }

/** The latest return the employee made of that unit. */
export interface AssetReturnInfo {
  id: number; return_condition: ReturnCondition; return_date: string; note: string | null; image_url: string | null; status: AssetRequestStatus;
  decision_reason: string | null; decided_by_name: string | null; decided_at: string | null; created_at: string;
}

/** What the signed-in viewer may do with a request of their own (the server decides). */
export interface MyAssetCan { edit: boolean; delete: boolean; return: boolean; edit_return: boolean; delete_return: boolean }

/** One of the signed-in employee's own requests, with the unit they were given and any return. */
export interface MyAsset {
  id: number; category_id: number; category_name: string; description: string; status: AssetRequestStatus;
  decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string;
  allocation: AssetAllocationInfo | null; return: AssetReturnInfo | null; can: MyAssetCan;
}

/** A request in the approver's list. */
export interface AssetRequestRow {
  id: number; employee: AssetPerson; category_id: number; category_name: string; available: number; description: string; status: AssetRequestStatus;
  decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string; allocation: AssetAllocationInfo | null;
  can: { approve: boolean; reject: boolean };
}

/** A return in the approver's list: the request status (Pending / Approved / Rejected) and, separately, the condition the employee reported. */
export interface AssetReturnRow {
  id: number; allocation_id: number; employee: AssetPerson; asset_name: string; serial_no: string; assigned_at: string; return_condition: ReturnCondition; return_date: string;
  note: string | null; image_url: string | null; status: AssetRequestStatus; decision_reason: string | null; decided_by_name: string | null; decided_at: string | null; created_at: string;
  can: { approve: boolean; reject: boolean };
}

/** An asset HR can give (with how many of its units are available). */
export interface AssetChoice { id: number; name: string; category_id: number; category_name: string; available: number }
/** A kind of asset the employee can ask for (a category that still has an available unit). */
export interface CategoryChoice { id: number; name: string; available: number }

/** One hand-over in Asset History: which unit an employee held, from when to when, and the condition it came back in. */
export interface AssetHistoryRow {
  id: number; asset_id: number; asset_name: string; category_name: string; serial_no: string; employee: AssetPerson;
  assigned_at: string; returned_at: string | null; return_condition: ReturnCondition | null;
}

/** A unit an employee holds right now (Asset Dashboard). */
export interface DashboardHeld { employee_name: string; badge_id: string | null; asset_name: string; serial_no: string; assigned_at: string }
/** A return HR has accepted (Asset Dashboard). */
export interface DashboardReturned { employee_name: string; badge_id: string | null; asset_name: string; serial_no: string; return_date: string; return_condition: ReturnCondition }

/** Assets → Dashboard: my own assets (`own`) or my team's / everyone's (`team`, by the permission's scope). */
export interface AssetDashboard {
  view: 'own' | 'team'; today: string; headcount: number;
  holding: { units: number; people: number };
  requests: { requested: number; approved: number; rejected: number };
  /** Pending returns and waiting requests: only for someone who may see them, otherwise null (the card is not shown). */
  pending_returns: number | null; waiting_requests: number | null;
  year: { year: number; handovers: number; by_month: { month: number; count: number }[] };
  by_category: { name: string; count: number }[];
  held: DashboardHeld[]; recent_returns: DashboardReturned[];
  /** The whole stock, only for someone who may view assets (HR). */
  stock: { total: number; available: number; allocated: number; damaged: number; lost: number } | null;
}
