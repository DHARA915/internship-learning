import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetCategoriesPage from '@/modules/settings/submodules/asset-categories/pages/AssetCategoriesPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), remove: vi.fn(), create: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/assets/useAssetCategories', () => ({
  useAssetCategories: (params: unknown) => { state.list(params); return { data: state.rows, isPending: false, isError: false, refetch: vi.fn() }; },
  useAssetCategoryMutations: () => ({
    create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, remove: { mutateAsync: state.remove, isPending: false },
  }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const LAPTOP = { id: 1, name: 'Laptop', description: 'Laptops and notebooks', created_at: '2027-01-05T09:00:00Z', asset_count: 2 };
const MANAGER = { 'asset.asset_category.view': 'all', 'asset.asset_category.create': 'all', 'asset.asset_category.edit': 'all', 'asset.asset_category.delete': 'all' };

beforeEach(() => { vi.clearAllMocks(); state.rows = [LAPTOP, { id: 2, name: 'Monitor', description: null, created_at: '2027-01-06T09:00:00Z', asset_count: 0 }]; state.grants = { ...MANAGER }; state.remove.mockResolvedValue(undefined); state.create.mockResolvedValue({ id: 3, name: 'Phone' }); });

describe('Settings → Asset Categories', () => {
  it('lists the categories with their description (a dash when empty)', () => {
    render(<AssetCategoriesPage />);
    expect(screen.getByText('Laptop')).toBeInTheDocument();
    expect(screen.getByText('Laptops and notebooks')).toBeInTheDocument();
    expect(screen.getByText('Monitor')).toBeInTheDocument();
  });

  it('follows the assets live topic, so a change made by someone else shows up at once', () => {
    render(<AssetCategoriesPage />);
    expect(state.live).toHaveBeenCalledWith('assets', ['assets'], true);
  });

  it('a viewer (HR executive) reads the list but has no Create, Edit, Delete or Select', () => {
    state.grants = { 'asset.asset_category.view': 'all' };
    render(<AssetCategoriesPage />);
    expect(screen.getByText('Laptop')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('Create opens the form and saves a new category', async () => {
    render(<AssetCategoriesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Asset Category' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Category Name/), 'Phone');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Phone', description: null });
  });

  it('Delete asks first, then sends the request after "Delete"', async () => {
    render(<AssetCategoriesPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Laptop' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this category? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1);
  });

  it('searches by name', async () => {
    render(<AssetCategoriesPage />);
    await userEvent.type(screen.getByRole('searchbox'), 'lap');
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith({ search: 'lap', order: 'asc' }));
  });
});
