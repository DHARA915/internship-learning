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

export interface AssetBatchBody { batch_number: string; description: string | null }
export interface AssetBatchParams { search?: string; order?: 'asc' | 'desc' }
