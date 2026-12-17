import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalaryStructureFormDialog } from '@/modules/payroll/submodules/configuration/components/SalaryStructureFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), onClose: vi.fn(), detail: undefined as unknown }));
const COMPONENTS = [
  { id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, is_active: true },
  { id: 2, name: 'Special Allowance', kind: 'allowance', calc_type: 'fixed', value: 300, is_active: true },
  { id: 3, name: 'Pension Contribution', kind: 'deduction', calc_type: 'percent_of_basic', value: 12, is_active: true },
];
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({ useSalaryComponents: () => ({ data: COMPONENTS }) }));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({
  useSalaryStructure: () => ({ data: state.detail }),
  useSalaryStructureMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

/** Chooses an option of the select with this label. */
async function choose(name: RegExp, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(option) }));
}

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); state.detail = undefined; });

describe('Create / update a salary structure', () => {
  it('asks for the name under its field and sends nothing', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the name')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('a structure with no components is allowed and says pay will be basic only', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    expect(screen.getByText(/pay will be basic pay only/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Name/), 'Basic only');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Basic only', description: null, components: [] }, expect.anything());
  });

  it('adds components, works the preview out live, and sends the exact payload (with an override)', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), 'Standard Employee');
    await userEvent.click(screen.getByRole('button', { name: /Add component/ }));
    await choose(/^Component/, 'House Rent Allowance');
    await userEvent.click(screen.getByRole('button', { name: /Add component/ }));
    await userEvent.click(screen.getAllByRole('combobox', { name: /^Component/ })[1] as HTMLElement);
    expect(screen.queryByRole('option', { name: /House Rent Allowance/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: /Pension Contribution/ }));

    const preview = screen.getByRole('region', { name: 'Preview' });
    expect(within(preview).getByText('Gross pay').parentElement).toHaveTextContent('9,100.00');
    expect(within(preview).getByText('Total deductions').parentElement).toHaveTextContent('780.00');

    await userEvent.type(screen.getAllByLabelText(/^Override percent/)[0] as HTMLElement, '50');
    expect(within(screen.getByRole('region', { name: 'Preview' })).getByText('Gross pay').parentElement).toHaveTextContent('9,750.00');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      name: 'Standard Employee', description: null, components: [{ component_id: 1, value_override: 50 }, { component_id: 3, value_override: null }],
    }, expect.anything());
  });

  it('a row can be removed', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('button', { name: /Add component/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove component 1' }));
    expect(screen.queryByRole('combobox', { name: /^Component/ })).not.toBeInTheDocument();
  });

  it('edit opens filled in from the structure, keeping an archived component it already has', () => {
    state.detail = {
      id: 5, name: 'Standard Employee', description: 'Everyone', is_active: true, basic: 6500, created_at: '', updated_at: '', used_in: [],
      totals: { allowances: 2600, gross: 9100, deductions: 0, net: 9100 },
      lines: [{ component_id: 9, name: 'Old Bonus', kind: 'allowance', calc_type: 'fixed', value: 100, value_override: 250, effective_value: 250, amount: 250, component_active: false }],
    };
    render(<SalaryStructureFormDialog target={{ mode: 'edit', row: { id: 5, name: 'Standard Employee', description: null, is_active: true, component_count: 1, allowances_total: 250, deductions_total: 0, created_at: '', updated_at: '' } }} onClose={state.onClose} />);
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Standard Employee');
    expect(screen.getByLabelText(/^Override amount/)).toHaveValue(250);
    expect(within(screen.getByRole('region', { name: 'Preview' })).getByText(/Old Bonus/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Preview' })).getByText('Archived')).toBeInTheDocument();
  });
});
