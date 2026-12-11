/** Assets → Asset Batches: a purchase lot that assets are grouped under. */
export interface AssetBatch {
  id: number;
  batch_number: string;
  description: string | null;
  created_at: string;
}

export interface AssetBatchBody { batch_number: string; description: string | null }
export interface AssetBatchParams { search?: string; order?: 'asc' | 'desc' }
