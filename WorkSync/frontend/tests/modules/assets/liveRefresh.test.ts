import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('../../../src/modules/{assets,settings}/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const sourceOf = (suffix: string) => Object.entries(SOURCES).find(([path]) => path.endsWith(suffix))?.[1] ?? '';

describe('every Assets screen reloads when assets change (create, edit, delete, allocate, return)', () => {
  it.each([
    ['Assets', 'assets/pages/AssetsPage.tsx', 'live={ASSETS_LIVE}'],
    ['Asset Batches', 'asset-batches/pages/AssetBatchesPage.tsx', 'live={{ topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all }}'],
    ['Asset Categories (Settings)', 'asset-categories/pages/AssetCategoriesPage.tsx', 'live={{ topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all }}'],
  ])('%s follows the assets live topic', (_name, file, expected) => {
    expect(sourceOf(file)).toContain(expected);
  });
});
