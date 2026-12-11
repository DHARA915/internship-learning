export type AssetStatus = 'available' | 'not_available';
export type AssetItemStatus = 'available' | 'allocated' | 'damaged' | 'lost';

/** One asset (a purchase of one kind of thing) as the list shows it. Status and the counts are worked out by the server from its items. */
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
export interface AssetPage { data: Asset[]; total: number; page: number; per_page: number }

export interface AssetParams {
  search?: string; status?: string; warranty?: string; category_id?: string; batch_id?: string; purchase_from?: string; purchase_to?: string; page: number; per_page: number;
}
export interface AssetItemParams { search?: string; status?: string }

export interface AssetBody {
  name: string; purchase_date: string; cost_per_item: number; category_id: number; batch_id: number; warranty_expiry: string | null; description: string | null;
}
export interface AssetCreateBody extends AssetBody { serial_start: string; quantity: number }
export interface AssetItemBody { serial_no: string; status: 'available' | 'damaged' | 'lost' }

/** The live check under the Create Asset form: the first and last serial the series makes, and any that already exist. */
export interface AssetPreview { first: string | null; last: string | null; count: number; clashes: { serial_no: string; asset_name: string }[] }
export interface AssetPreviewParams { serial_start: string; quantity: number }
