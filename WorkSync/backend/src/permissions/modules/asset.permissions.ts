import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('asset');

// Rows of the role editor, in sidebar order. Each submodule adds its own rows here as it is built.
feature('Asset Categories', 'asset_category', 'Asset Categories (Settings: the kinds of asset, shown in the Create Asset form)', ['view', 'create', 'edit', 'delete']);
feature('Assets', 'asset', 'Assets (the assets and their items: HR manager and Admin manage them, HR executive views)', ['view', 'create', 'edit', 'delete']);
feature('Asset Batches', 'asset_batch', 'Asset Batches (purchase lots: HR manager and Admin manage them, HR executive views)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. ASSET_KEYS.assetCategory.create → 'asset.asset_category.create'. */
const ASSET_KEYS = {
  asset: { view: 'asset.asset.view', create: 'asset.asset.create', edit: 'asset.asset.edit', delete: 'asset.asset.delete' },
  assetCategory: { view: 'asset.asset_category.view', create: 'asset.asset_category.create', edit: 'asset.asset_category.edit', delete: 'asset.asset_category.delete' },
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
    hr_executive: grant('all', [...keysOf('asset_category', ['view']), ...keysOf('asset_batch', ['view']), ...keysOf('asset', ['view'])]),
    hr_manager: grant('all', [...keysOf('asset_category'), ...keysOf('asset_batch'), ...keysOf('asset')]),
  },
};
