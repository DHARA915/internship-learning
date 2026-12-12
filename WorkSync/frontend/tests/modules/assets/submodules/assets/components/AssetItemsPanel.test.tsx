import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetItemsPanel } from '@/modules/assets/submodules/assets/components/AssetItemsPanel';

const state = vi.hoisted(() => ({ items: [] as unknown[], params: vi.fn(), duplicate: vi.fn(), remove: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/assets/useAssets', () => ({
  useAssetItems: (_id: number, params: unknown) => { state.params(params); return { data: state.items, isPending: false }; },
  useAssetMutations: () => ({
    duplicateItem: { mutate: state.duplicate, isPending: false }, removeItem: { mutate: state.remove, isPending: false }, updateItem: { mutateAsync: state.update, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const ITEMS = [
  { id: 1, asset_id: 5, serial_no: 'LAP-001', status: 'available', created_at: '' },
  { id: 2, asset_id: 5, serial_no: 'LAP-002', status: 'allocated', created_at: '' },
  { id: 3, asset_id: 5, serial_no: 'LAP-003', status: 'damaged', created_at: '' },
];
const ALL = { create: true, edit: true, delete: true };

beforeEach(() => { vi.clearAllMocks(); state.items = ITEMS; });

describe('Asset items', () => {
  it('lists every item with its status', () => {
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    expect(screen.getByText('Items (3)')).toBeInTheDocument();
    expect(screen.getByText('LAP-002')).toBeInTheDocument();
    expect(within(screen.getByText('LAP-002').closest('tr')!).getByText('Allocated')).toBeInTheDocument();
    expect(within(screen.getByText('LAP-003').closest('tr')!).getByText('Damaged')).toBeInTheDocument();
  });

  it('a viewer sees the items and no Duplicate, Edit or Delete', () => {
    render(<AssetItemsPanel assetId={5} can={{ create: false, edit: false, delete: false }} />);
    expect(screen.getByText('LAP-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duplicate|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('Duplicate adds the next serial at once', async () => {
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    await userEvent.click(screen.getByRole('button', { name: 'Duplicate LAP-001' }));
    expect(state.duplicate).toHaveBeenCalledWith({ id: 5, itemId: 1 }, expect.anything());
  });

  it('Delete asks first and sends only after "Delete"', async () => {
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete LAP-003' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete item LAP-003? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith({ id: 5, itemId: 3 }, expect.anything());
  });

  it('Edit opens the item form filled in and saves the serial and status', async () => {
    state.update.mockResolvedValue({ serial_no: 'LAP-009' });
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit LAP-003' }));
    const serial = screen.getByLabelText(/Serial Number/);
    expect(serial).toHaveValue('LAP-003');
    await userEvent.clear(serial);
    await userEvent.type(serial, 'LAP-009');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 5, itemId: 3, body: { serial_no: 'LAP-009', status: 'damaged' } });
  });

  it('searches by serial number', async () => {
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    await userEvent.type(screen.getByRole('searchbox'), 'LAP-00');
    await vi.waitFor(() => expect(state.params).toHaveBeenLastCalledWith({ search: 'LAP-00', status: undefined }));
  });

  it('status chips filter the items, one at a time, and a second click clears it', async () => {
    render(<AssetItemsPanel assetId={5} can={ALL} />);
    await userEvent.click(screen.getByRole('button', { name: /Damaged/ }));
    expect(state.params).toHaveBeenLastCalledWith({ search: undefined, status: 'damaged' });
    await userEvent.click(screen.getByRole('button', { name: /Lost/ }));
    expect(state.params).toHaveBeenLastCalledWith({ search: undefined, status: 'lost' });
    await userEvent.click(screen.getByRole('button', { name: /Lost/ }));
    expect(state.params).toHaveBeenLastCalledWith({ search: undefined, status: undefined });
  });
});
