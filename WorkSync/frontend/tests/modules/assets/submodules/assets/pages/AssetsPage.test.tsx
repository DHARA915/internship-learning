import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetsPage from '@/modules/assets/submodules/assets/pages/AssetsPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), remove: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/assets/useAssets', () => ({
  useAssets: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useAsset: () => ({ data: undefined }),
  useAssetItems: () => ({ data: [], isPending: false }),
  useAssetPreview: () => ({ data: undefined }),
  useAssetMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false },
    duplicateItem: { mutate: vi.fn(), isPending: false }, updateItem: { mutateAsync: vi.fn(), isPending: false }, removeItem: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/assets/useAssetCategories', () => ({
  useAssetCategories: () => ({ data: [{ id: 1, name: 'Laptop', description: null, created_at: '', asset_count: 1 }] }),
  useAssetCategoryMutations: () => ({ create: { mutateAsync: vi.fn() }, update: { mutateAsync: vi.fn() }, remove: { mutateAsync: vi.fn() } }),
}));
vi.mock('@/hooks/queries/assets/useAssetBatches', () => ({
  useAssetBatches: () => ({ data: [{ id: 2, batch_number: 'BATCH-2026-01', description: null, created_at: '', asset_count: 1, item_count: 10 }] }),
  useAssetBatchMutations: () => ({ create: { mutateAsync: vi.fn() }, update: { mutateAsync: vi.fn() }, remove: { mutateAsync: vi.fn() } }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const asset = (patch: object = {}) => ({
  id: 5, name: 'Dell Latitude 5440', serial_start: 'LAP-001', purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, category_name: 'Laptop', batch_id: 2, batch_number: 'BATCH-2026-01',
  warranty_expiry: '2029-02-10', expired: false, description: null, created_at: '', total: 10, allocated: 2, available: 8, status: 'available', ...patch,
});
const MANAGER = { 'asset.asset.view': 'all', 'asset.asset.create': 'all', 'asset.asset.edit': 'all', 'asset.asset.delete': 'all', 'asset.asset_category.view': 'all', 'asset.asset_batch.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = [asset(), asset({ id: 6, name: 'Samsung Monitor', total: 4, allocated: 4, available: 0, status: 'not_available', warranty_expiry: '2025-01-01', expired: true })];
});

describe('Assets list', () => {
  it('shows the counts, the status badge and an Expired mark on a warranty that is over', () => {
    render(<AssetsPage />);
    const row = screen.getByText('Dell Latitude 5440').closest('tr')!;
    expect(within(row).getByText('Available')).toBeInTheDocument();
    expect(within(row).getByText('Laptop')).toBeInTheDocument();
    const second = screen.getByText('Samsung Monitor').closest('tr')!;
    expect(within(second).getByText('Not Available')).toBeInTheDocument();
    expect(within(second).getByText('Expired')).toBeInTheDocument();
  });

  it('follows the assets live topic', () => {
    render(<AssetsPage />);
    expect(state.live).toHaveBeenCalledWith('assets', ['assets'], true);
  });

  it('a viewer reads the list and has no Create, Edit or Delete', () => {
    state.grants = { 'asset.asset.view': 'all' };
    render(<AssetsPage />);
    expect(screen.getByText('Dell Latitude 5440')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Create|Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('the quick filters Available, Not Available and Expired ask the server, and a second click clears them', async () => {
    render(<AssetsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Not Available' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'not_available' }));
    await userEvent.click(screen.getByRole('button', { name: 'Expired' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'not_available', warranty: 'expired' }));
    await userEvent.click(screen.getByRole('button', { name: 'Not Available' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined, warranty: 'expired' }));
  });

  it('Delete names the asset and its items, asks first, then deletes', async () => {
    render(<AssetsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Dell Latitude 5440' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete "Dell Latitude 5440" and its 10 items? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(5, expect.anything());
  });

  it('Create opens the form; clicking a row opens the details window', async () => {
    render(<AssetsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Asset' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByText('Samsung Monitor'));
    expect(screen.getByRole('dialog', { name: 'Samsung Monitor' })).toBeInTheDocument();
    expect(screen.getByText('Items (0)')).toBeInTheDocument();
  });
});
