import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { AssetBatchFormDialog } from '@/modules/assets';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/assets/useAssetBatches', () => ({
  useAssetBatchMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const onSaved = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 9, batch_number: 'B-9', description: null }); state.update.mockResolvedValue({ id: 1, batch_number: 'B-1', description: 'x' }); });

describe('Asset batch form', () => {
  it('needs a batch number: the message is under the field and nothing is sent', async () => {
    render(<AssetBatchFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Batch Number is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('saves the trimmed number with an empty description as null, tells the caller and closes', async () => {
    render(<AssetBatchFormDialog target="new" onClose={onClose} onSaved={onSaved} />);
    await userEvent.type(screen.getByLabelText(/Batch Number/), '  B-9  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ batch_number: 'B-9', description: null });
    expect(onSaved).toHaveBeenCalledWith({ id: 9, batch_number: 'B-9', description: null });
    expect(onClose).toHaveBeenCalled();
  });

  it('starts with the number typed in the Create Asset form', () => {
    render(<AssetBatchFormDialog target="new" initialNumber="B-77" onClose={onClose} />);
    expect(screen.getByLabelText(/Batch Number/)).toHaveValue('B-77');
  });

  it('"Save And Add Another" saves, empties the form and stays open (only where it is offered)', async () => {
    render(<AssetBatchFormDialog target="new" onClose={onClose} allowAddAnother />);
    await userEvent.type(screen.getByLabelText(/Batch Number/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Batch Number/)).toHaveValue('');
  });

  it('has no "Save And Add Another" when it is used inside another form', () => {
    render(<AssetBatchFormDialog target="new" onClose={onClose} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under the number and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { batch_number: 'Batch "B-1" already exists. Use another batch number, or edit the existing batch.' }));
    render(<AssetBatchFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Batch Number/), 'B-1');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    render(<AssetBatchFormDialog target={{ id: 1, batch_number: 'B-1', description: 'Laptops', created_at: '2027-01-05', asset_count: 0, item_count: 0 }} onClose={onClose} />);
    expect(screen.getByLabelText(/Batch Number/)).toHaveValue('B-1');
    expect(screen.getByLabelText(/Description/)).toHaveValue('Laptops');
    await userEvent.type(screen.getByLabelText(/Description/), ' and monitors');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { batch_number: 'B-1', description: 'Laptops and monitors' } });
  });
});
