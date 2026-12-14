import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdditionalInfoFieldFormDialog } from '@/modules/employee/submodules/configuration/components/AdditionalInfoFieldFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({
  useConfigurationMutations: () => ({ create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.create.mockResolvedValue({}); });

describe('Additional info field form', () => {
  it('starts on step 1 (Field), with Active on and no Options or Order field', () => {
    render(<AdditionalInfoFieldFormDialog target="new" onClose={onClose} />);
    expect(screen.getByLabelText(/Active/)).toBeChecked();
    expect(screen.queryByLabelText(/Options/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Order/)).not.toBeInTheDocument();
  });

  it('shows Options only for the Dropdown type, and moves to step 2 (Order) on Next', async () => {
    render(<AdditionalInfoFieldFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Label/), 'Hobby');
    await pick(/^Type$/, 'Dropdown');
    expect(screen.getByLabelText(/Options/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Options/), 'Reading\nSports');
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByLabelText(/Order/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Hobby', field_type: 'select', options: ['Reading', 'Sports'], sort_order: 0 }));
  });

  it('sends no options for a non-dropdown type even if some were typed earlier', async () => {
    render(<AdditionalInfoFieldFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Label/), 'Note');
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Note', field_type: 'text', options: [] }));
  });

  it('will not move to step 2 without a label', async () => {
    render(<AdditionalInfoFieldFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Label is required')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Order/)).not.toBeInTheDocument();
  });

  it('a Dropdown needs at least 2 options', async () => {
    render(<AdditionalInfoFieldFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Label/), 'Hobby');
    await pick(/^Type$/, 'Dropdown');
    await userEvent.type(screen.getByLabelText(/Options/), 'Reading');
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('A dropdown needs at least 2 options')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Order/)).not.toBeInTheDocument();
  });
});
