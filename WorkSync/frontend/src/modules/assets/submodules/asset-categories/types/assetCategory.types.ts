/** Assets → Asset Categories: the kinds of asset (Laptop, Mobile Phone ...), kept in Settings. */
export interface AssetCategory {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  /** How many assets use this category. */
  asset_count: number;
}

export interface AssetCategoryBody { name: string; description: string | null }
export interface AssetCategoryParams { search?: string; order?: 'asc' | 'desc' }
