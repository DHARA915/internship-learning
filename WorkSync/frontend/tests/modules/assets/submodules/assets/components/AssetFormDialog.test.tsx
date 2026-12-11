import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { AssetFormDialog } from '@/modules/assets/submodules/assets/components/AssetFormDialog';
import type { Asset } from '@/modules/assets';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), preview: { data: undefined as unknown } }));
vi.mock('@/hooks/queries/assets/useAssets', () => ({
  useAssetMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
  useAssetPreview: () => ({ data: state.preview.data }),
}));
vi.mock('@/hooks/queries/assets/useAssetCategories', () => ({
  useAssetCategories: () => ({ data: [{ id: 1, name: 'Laptop', description: null, created_at: '', asset_count: 0 }] }),
  useAssetCategoryMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/assets/useAssetBatches', () => ({
  useAssetBatches: () => ({ data: [{ id: 2, batch_number: 'BATCH-2026-01', description: null, created_at: '', asset_count: 0, item_count: 0 }] }),
  useAssetBatchMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const ASSET: Asset = {
  id: 5, name: 'Dell Latitude 5440', serial_start: 'LAP-001', purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, category_name: 'Laptop', batch_id: 2, batch_number: 'BATCH-2026-01',
  warranty_expiry: '2029-02-10', expired: false, description: 'Notebook', created_at: '', total: 10, allocated: 0, available: 10, status: 'available',
};
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); state.preview.data = { first: 'LAP-001', last: 'LAP-003', count: 3, clashes: [] }; });

describe('Create asset', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the asset name')).toBeInTheDocument();
    for (const message of ['Enter the first serial number', 'Enter the purchase date', 'Enter the cost of one item', 'Choose a category', 'Choose a batch']) expect(screen.getByText(message)).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the exact payload: numbers as numbers, an empty warranty and description as null', async () => {
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Asset Name/), '  Dell Latitude 5440 ');
    await userEvent.type(screen.getByLabelText(/Serial Number/), 'LAP-001');
    await userEvent.clear(screen.getByLabelText(/Quantity/));
    await userEvent.type(screen.getByLabelText(/Quantity/), '3');
    await userEvent.type(screen.getByLabelText(/Purchase Date/), '2026-02-10');
    await userEvent.type(screen.getByLabelText(/Cost/), '950');
    await pick(/Category/, 'Laptop');
    await pick(/Batch Number/, 'BATCH-2026-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      name: 'Dell Latitude 5440', serial_start: 'LAP-001', quantity: 3, purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, batch_id: 2, warranty_expiry: null, description: null,
    }, expect.anything());
  });

  it('tells what the series will make while the form is filled in', async () => {
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Serial Number/), 'LAP-001');
    expect(await screen.findByText('Creates 3 items: LAP-001 to LAP-003')).toBeInTheDocument();
  });

  it('warns under the serial field when a serial of the series already exists', async () => {
    state.preview.data = { first: 'LAP-001', last: 'LAP-003', count: 3, clashes: [{ serial_no: 'LAP-002', asset_name: 'HP ProBook' }] };
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Serial Number/), 'LAP-001');
    expect(await screen.findByText('Serial LAP-002 already exists (HP ProBook). Start the series at a number that is free.')).toBeInTheDocument();
  });

  it('the category and batch lists end with a create option that opens the same dialog, with what was typed', async () => {
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Category/ }));
    await userEvent.keyboard('Tablet');
    await userEvent.click(await screen.findByText('Create category'));
    const dialog = await screen.findByRole('dialog', { name: 'Create Asset Category' });
    expect(within(dialog).getByLabelText(/Category Name/)).toHaveValue('Tablet');
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { serial_start: 'Serial LAP-001 already exists (Dell). Start the series at a number that is free.' })));
    render(<AssetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Asset Name/), 'X');
    await userEvent.type(screen.getByLabelText(/Serial Number/), 'LAP-001');
    await userEvent.type(screen.getByLabelText(/Purchase Date/), '2026-02-10');
    await userEvent.type(screen.getByLabelText(/Cost/), '1');
    await pick(/Category/, 'Laptop');
    await pick(/Batch Number/, 'BATCH-2026-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Serial LAP-001 already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit asset', () => {
  it('opens filled in without the serial series or quantity, and sends only the asset fields', async () => {
    render(<AssetFormDialog target={{ mode: 'edit', asset: ASSET }} onClose={onClose} />);
    expect(screen.getByLabelText(/Asset Name/)).toHaveValue('Dell Latitude 5440');
    expect(screen.queryByLabelText(/Serial Number/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Quantity/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Asset Name/), ' Plus');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 5, body: { name: 'Dell Latitude 5440 Plus', purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, batch_id: 2, warranty_expiry: '2029-02-10', description: 'Notebook' },
    }, expect.anything());
  });
});
