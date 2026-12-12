import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApproveRequestDialog } from '@/modules/assets/submodules/request-allocation/components/ApproveRequestDialog';

const state = vi.hoisted(() => ({ assets: [] as unknown[], units: vi.fn(), mutate: vi.fn() }));
vi.mock('@/hooks/queries/assets/useRequestAllocation', () => ({
  useRequestAssetChoices: () => ({ data: state.assets, isPending: false }),
  useAssetUnits: (assetId: number | null) => { state.units(assetId); return { data: assetId === 1 ? [{ id: 20, asset_id: 1, serial_no: 'LAP-002', status: 'available' }] : [], isPending: false }; },
  useRequestAllocationMutations: () => ({ approveRequest: { mutate: state.mutate, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const REQUEST = {
  id: 7, employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null }, category_id: 1, category_name: 'Laptop', available: 3, description: 'Slow laptop', status: 'requested' as const,
  decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2026-12-01T00:00:00Z', allocation: null, can: { approve: true, reject: true },
};

beforeEach(() => { vi.clearAllMocks(); });

describe('Assets → give an asset to a request', () => {
  it('shows what was asked (category and description), starts on the only asset of that category that has stock, and sends the chosen asset and item', async () => {
    state.assets = [
      { id: 5, name: 'Samsung Monitor', category_id: 2, category_name: 'Monitor', available: 8 },
      { id: 1, name: 'Dell Latitude 5440', category_id: 1, category_name: 'Laptop', available: 3 },
    ];
    render(<ApproveRequestDialog request={REQUEST} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Give an Asset to Hannah Kim' });
    expect(dialog).toHaveTextContent('Asked for Laptop');
    expect(dialog).toHaveTextContent('Slow laptop');
    expect(state.units).toHaveBeenLastCalledWith(1);
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Serial Number/ }));
    await userEvent.click(screen.getByRole('option', { name: 'LAP-002' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(state.mutate).toHaveBeenCalledWith({ id: 7, body: { asset_id: 1, asset_item_id: 20 }, file: null }, expect.anything());
  });

  it('asks for the asset when the category has several (or none with stock) and refuses to send without an item', async () => {
    state.assets = [
      { id: 1, name: 'Dell Latitude 5440', category_id: 1, category_name: 'Laptop', available: 3 },
      { id: 2, name: 'MacBook Pro 14', category_id: 1, category_name: 'Laptop', available: 2 },
    ];
    render(<ApproveRequestDialog request={REQUEST} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await within(dialog).findByText('Choose an asset')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose the item to give (by serial number)')).toBeInTheDocument();
    expect(state.mutate).not.toHaveBeenCalled();
  });
});
