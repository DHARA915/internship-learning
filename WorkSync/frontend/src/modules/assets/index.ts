// Public API of the assets module — import from '@/modules/assets' only.
export { assetRoutes } from './assets.routes';
export { assetBatchService } from './submodules/asset-batches/services/assetBatch.service';
export type * from './submodules/asset-batches/types/assetBatch.types';
export { AssetBatchFormDialog } from './submodules/asset-batches/components/AssetBatchFormDialog';
export { assetCategoryService } from './submodules/asset-categories/services/assetCategory.service';
export type * from './submodules/asset-categories/types/assetCategory.types';
export { AssetCategoryFormDialog } from './submodules/asset-categories/components/AssetCategoryFormDialog';
export { assetService } from './submodules/assets/services/asset.service';
export type * from './submodules/assets/types/asset.types';
export { requestAllocationService } from './submodules/request-allocation/services/requestAllocation.service';
export type * from './submodules/request-allocation/types/requestAllocation.types';
export { assetHistoryService } from './submodules/asset-history/services/assetHistory.service';
export type * from './submodules/asset-history/types/assetHistory.types';
export { assetDashboardService } from './submodules/dashboard/services/dashboard.service';
export type * from './submodules/dashboard/types/dashboard.types';
