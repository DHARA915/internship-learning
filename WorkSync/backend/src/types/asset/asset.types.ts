/** Assets → Asset Categories: the kinds of asset. */
export interface AssetCategory {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

/** Assets → Asset Batches: a purchase lot that assets are grouped under. */
export interface AssetBatch {
  id: number;
  batch_number: string;
  description: string | null;
  created_at: string;
}
