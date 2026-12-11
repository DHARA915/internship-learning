import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('asset');

// Rows of the role editor, in sidebar order. Each submodule adds its own rows here as it is built.
feature('Dashboard', 'dashboard', 'Asset Dashboard (scope: own = my assets, direct_reports = my team too, all = everyone)', ['view']);
feature('Asset Categories', 'asset_category', 'Asset Categories (Settings: the kinds of asset, shown in the Create Asset form)', ['view', 'create', 'edit', 'delete']);
feature('Assets', 'asset', 'Assets (the assets and their items: HR manager and Admin manage them, HR executive views)', ['view', 'create', 'edit', 'delete']);
feature('My Assets', 'my_asset', 'My Assets (your own requests and returns)', ['view', 'create', 'edit', 'delete']);
feature('Asset Requests', 'asset_request', 'Asset Requests (give a unit or reject)', ['view', 'approve']);
feature('Return Requests', 'return_request', 'Return Requests (accept or reject)', ['view', 'approve']);
feature('Asset History', 'asset_history', 'Asset History (who held which unit and when)', ['view']);
feature('Asset Batches', 'asset_batch', 'Asset Batches (purchase lots: HR manager and Admin manage them, HR executive views)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. ASSET_KEYS.assetCategory.create → 'asset.asset_category.create'. */
const ASSET_KEYS = {
  assetDashboard: { view: 'asset.dashboard.view' },
  asset: { view: 'asset.asset.view', create: 'asset.asset.create', edit: 'asset.asset.edit', delete: 'asset.asset.delete' },
  assetCategory: { view: 'asset.asset_category.view', create: 'asset.asset_category.create', edit: 'asset.asset_category.edit', delete: 'asset.asset_category.delete' },
  myAsset: { view: 'asset.my_asset.view', create: 'asset.my_asset.create', edit: 'asset.my_asset.edit', delete: 'asset.my_asset.delete' },
  assetRequest: { view: 'asset.asset_request.view', approve: 'asset.asset_request.approve' },
  returnRequest: { view: 'asset.return_request.view', approve: 'asset.return_request.approve' },
  assetHistory: { view: 'asset.asset_history.view' },
  assetBatch: { view: 'asset.asset_batch.view', create: 'asset.asset_batch.create', edit: 'asset.asset_batch.edit', delete: 'asset.asset_batch.delete' },
} as const;

/**
 * Who does what. Assets belong to the company, so every key has the scope "all": a role either has it or it does not.
 * HR executive reads everything; HR manager and Admin (who holds every key) create, change and delete.
 */
export const assetPermissions: ModuleDef<typeof ASSET_KEYS> = {
  key: 'asset',
  label: 'Assets',
  features,
  keys: ASSET_KEYS,
  defaultGrants: {
    // Everyone can ask for an asset and return it (always their own).
    employee: grant('own', [...keysOf('my_asset'), ...keysOf('dashboard')]),
    // A reporting manager also sees the assets held by their direct reports.
    reporting_manager: grant('direct_reports', [...keysOf('dashboard')]),
    hr_executive: grant('all', [...keysOf('asset_category', ['view']), ...keysOf('asset_batch', ['view']), ...keysOf('asset', ['view']), ...keysOf('asset_request', ['view']), ...keysOf('return_request', ['view']), ...keysOf('asset_history'), ...keysOf('dashboard')]),
    hr_manager: grant('all', [...keysOf('asset_category'), ...keysOf('asset_batch'), ...keysOf('asset'), ...keysOf('asset_request'), ...keysOf('return_request'), ...keysOf('asset_history'), ...keysOf('dashboard')]),
  },
};
