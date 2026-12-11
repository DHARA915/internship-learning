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
