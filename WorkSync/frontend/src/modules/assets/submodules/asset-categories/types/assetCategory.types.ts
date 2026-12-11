/** Assets → Asset Categories: the kinds of asset (Laptop, Mobile Phone ...), kept in Settings. */
export interface AssetCategory {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface AssetCategoryBody { name: string; description: string | null }
export interface AssetCategoryParams { search?: string; order?: 'asc' | 'desc' }
