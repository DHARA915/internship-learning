import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetBatchesPage from '@/modules/assets/submodules/asset-batches/pages/AssetBatchesPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), remove: vi.fn(), create: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/assets/useAssetBatches', () => ({
  useAssetBatches: (params: unknown) => { state.list(params); return { data: state.rows, isPending: false, isError: false, refetch: vi.fn() }; },
  useAssetBatchMutations: () => ({
    create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, remove: { mutateAsync: state.remove, isPending: false },
  }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const JANUARY = { id: 1, batch_number: 'BATCH-2026-01', description: 'January 2026 laptop purchase', created_at: '2027-01-05T09:00:00Z', asset_count: 2, item_count: 12 };
const MANAGER = { 'asset.asset_batch.view': 'all', 'asset.asset_batch.create': 'all', 'asset.asset_batch.edit': 'all', 'asset.asset_batch.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.rows = [JANUARY, { id: 2, batch_number: 'BATCH-2026-02', description: null, created_at: '2027-02-05T09:00:00Z', asset_count: 0, item_count: 0 }];
  state.grants = { ...MANAGER };
  state.remove.mockResolvedValue(undefined);
  state.create.mockResolvedValue({ id: 3, batch_number: 'B-3', description: null });
});

describe('Assets → Asset Batches', () => {
  it('lists the batches with their description', () => {
    render(<AssetBatchesPage />);
    expect(screen.getByText('BATCH-2026-01')).toBeInTheDocument();
    expect(screen.getByText('January 2026 laptop purchase')).toBeInTheDocument();
    expect(screen.getByText('BATCH-2026-02')).toBeInTheDocument();
  });

  it('follows the assets live topic, so a change made by someone else shows up at once', () => {
    render(<AssetBatchesPage />);
    expect(state.live).toHaveBeenCalledWith('assets', ['assets'], true);
  });

  it('a viewer (HR executive) reads the list but has no Create, Edit, Delete or Select', () => {
    state.grants = { 'asset.asset_batch.view': 'all' };
    render(<AssetBatchesPage />);
    expect(screen.getByText('BATCH-2026-01')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('Create opens the form and saves a new batch', async () => {
    render(<AssetBatchesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Asset Batch' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Batch Number/), 'B-3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ batch_number: 'B-3', description: null });
  });

  it('clicking a row opens its details with Edit and Delete for a manager', async () => {
    render(<AssetBatchesPage />);
    await userEvent.click(screen.getByText('BATCH-2026-01'));
    const details = screen.getByRole('dialog', { name: /Details/ });
    expect(details).toHaveTextContent('January 2026 laptop purchase');
    expect(details).toHaveTextContent('Assets :2');
    expect(details).toHaveTextContent('Items :12');
    expect(screen.getAllByRole('button', { name: 'Edit' }).length).toBeGreaterThan(0);
  });

  it('Delete asks first, then sends the request after "Delete"', async () => {
    render(<AssetBatchesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete BATCH-2026-01' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this batch? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1);
  });

  it('searches by batch number or description', async () => {
    render(<AssetBatchesPage />);
    await userEvent.type(screen.getByRole('searchbox'), '2026');
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith({ search: '2026', order: 'asc' }));
  });
});
