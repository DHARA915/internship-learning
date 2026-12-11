import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { AssetCategoryFormDialog } from '@/modules/assets';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/assets/useAssetCategories', () => ({
  useAssetCategoryMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const onSaved = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 9, name: 'Phone', description: null }); state.update.mockResolvedValue({ id: 1, name: 'Laptop', description: 'x' }); });

describe('Asset category form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<AssetCategoryFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Category Name is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('saves the trimmed name with an empty description as null, tells the caller and closes', async () => {
    render(<AssetCategoryFormDialog target="new" onClose={onClose} onSaved={onSaved} />);
    await userEvent.type(screen.getByLabelText(/Category Name/), '  Phone  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Phone', description: null });
    expect(onSaved).toHaveBeenCalledWith({ id: 9, name: 'Phone', description: null });
    expect(onClose).toHaveBeenCalled();
  });

  it('starts with the name typed in the Create Asset form', () => {
    render(<AssetCategoryFormDialog target="new" initialName="Tablet" onClose={onClose} />);
    expect(screen.getByLabelText(/Category Name/)).toHaveValue('Tablet');
  });

  it('"Save And Add Another" saves, empties the form and stays open (only where it is offered)', async () => {
    render(<AssetCategoryFormDialog target="new" onClose={onClose} allowAddAnother />);
    await userEvent.type(screen.getByLabelText(/Category Name/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Category Name/)).toHaveValue('');
  });

  it('has no "Save And Add Another" when it is used inside another form', () => {
    render(<AssetCategoryFormDialog target="new" onClose={onClose} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under the name and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { name: 'A category named "Laptop" already exists. Use another name, or edit the existing one.' }));
    render(<AssetCategoryFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Category Name/), 'Laptop');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    render(<AssetCategoryFormDialog target={{ id: 1, name: 'Laptop', description: 'Notebooks', created_at: '2027-01-05', asset_count: 0 }} onClose={onClose} />);
    expect(screen.getByLabelText(/Category Name/)).toHaveValue('Laptop');
    expect(screen.getByLabelText(/Description/)).toHaveValue('Notebooks');
    await userEvent.type(screen.getByLabelText(/Description/), ' and tablets');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { name: 'Laptop', description: 'Notebooks and tablets' } });
  });
});
