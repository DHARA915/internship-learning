import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { CompanyFormDialog } from '@/modules/settings/submodules/organization/components/CompanyFormDialog';
import type { Company } from '@/modules/settings/submodules/organization/types/organization.types';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/settings/useOrganization', () => ({
  useOrganizationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({ id: 1 }); state.update.mockResolvedValue({ id: 1 }); });

describe('Company form', () => {
  it('needs a name: the message is under the field and nothing is sent', async () => {
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Company is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the trimmed values, empty optional fields as null, and closes', async () => {
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Company/), '  Acme Corp  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Acme Corp', address: null, country: null, state: null, city: null, zip: null, is_hq: false });
    expect(onClose).toHaveBeenCalled();
  });

  it('sends is_hq true when checked', async () => {
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Company/), 'Acme Corp');
    await userEvent.click(screen.getByLabelText(/Headquarters/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ is_hq: true }));
  });

  it('"Save And Add Another" saves, empties the form and stays open', async () => {
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Company/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Company/)).toHaveValue('');
  });

  it('has no "Save And Add Another" when editing', () => {
    render(<CompanyFormDialog target={{ id: 1, name: 'Acme', is_hq: false, address: null, country: null, state: null, city: null, zip: null }} onClose={onClose} />);
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockRejectedValue(new ApiError('Please correct the highlighted fields', 422, { name: 'A company named "Acme" already exists.' }));
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Company/), 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edit opens filled in and sends the id', async () => {
    const company: Company = { id: 7, name: 'Acme', is_hq: true, address: '1 Main St', country: 'US', state: 'CA', city: 'SF', zip: '94000' };
    render(<CompanyFormDialog target={company} onClose={onClose} />);
    expect(screen.getByLabelText(/^Company/)).toHaveValue('Acme');
    expect(screen.getByLabelText(/Headquarters/)).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 7, body: { name: 'Acme', address: '1 Main St', country: 'US', state: 'CA', city: 'SF', zip: '94000', is_hq: true } });
  });

  it('the zip code takes digits only: letters are dropped as they are typed, and a too short one is refused under the field', async () => {
    render(<CompanyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Company/), 'Acme Corp');
    const zip = screen.getByLabelText('Zip');
    await userEvent.type(zip, '7x3-0 0y1');
    expect(zip).toHaveValue('73001');
    await userEvent.clear(zip);
    await userEvent.type(zip, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the zip code using digits only (4 to 10 digits)')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });
});

