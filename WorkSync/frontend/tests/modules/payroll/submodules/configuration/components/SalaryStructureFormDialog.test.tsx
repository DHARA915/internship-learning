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
  { id: 4, name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120, is_active: true },
];
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({ useSalaryComponents: () => ({ data: COMPONENTS }) }));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({
  useSalaryStructure: () => ({ data: state.detail }),
  useCtcPreview: () => ({ data: undefined, isFetching: false }),
  useSalaryStructureMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const tick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name: `Use ${name}` }));
const listed = () => screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-label')).filter((label) => label?.startsWith('Use '));

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); state.detail = undefined; });

describe('Create / update a salary structure', () => {
  it('asks for the name under its field and sends nothing', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the name')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows each component with its type and rule, and puts the description last', () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    const list = screen.getByRole('region', { name: 'Components' });
    expect(within(list).getByText('House Rent Allowance')).toBeInTheDocument();
    expect(within(list).getByText('40% of basic')).toBeInTheDocument();
    expect(within(list).getAllByText('Allowance')).toHaveLength(2);
    expect(within(list).getAllByText('Deduction')).toHaveLength(2);
    const form = screen.getByRole('dialog');
    expect(screen.getByLabelText('Description').compareDocumentPosition(within(form).getByRole('region', { name: 'Components' })) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(screen.queryByText(/Preview on a basic pay/)).not.toBeInTheDocument();
  });

  it('searches the components by name', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByPlaceholderText('Search components'), 'tax');
    expect(listed()).toEqual(['Use Payroll Tax']);
    await userEvent.clear(screen.getByPlaceholderText('Search components'));
    await userEvent.type(screen.getByPlaceholderText('Search components'), 'nothing like this');
    expect(screen.getByText('No components match your search.')).toBeInTheDocument();
  });

  it('filters by type, ticks all shown, and clears', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Deduction' }));
    expect(listed()).toEqual(['Use Payroll Tax', 'Use Pension Contribution']);
    const all = screen.getByRole('checkbox', { name: 'Select all shown components' });
    await userEvent.click(all);
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    expect(all).toBeChecked();
    await userEvent.click(all);
    expect(screen.getByText('0 selected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('the heading box is ticked only while every shown component is ticked, never for just some', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    const all = screen.getByRole('checkbox', { name: 'Select all shown components' });
    await tick('House Rent Allowance');
    expect(all).not.toBeChecked();
    await userEvent.click(all);
    expect(all).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use House Rent Allowance' }));
    expect(all).not.toBeChecked();
  });

  it('a structure with no components is allowed', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), 'Basic only');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Basic only', description: null, pay_type: 'monthly', is_active: true, component_ids: [] }, expect.anything());
  });

  it('sends the exact payload for the ticked components', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), '  Standard Employee ');
    await tick('House Rent Allowance');
    await tick('Pension Contribution');
    await userEvent.type(screen.getByLabelText('Description'), 'Everyone');
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Standard Employee', description: 'Everyone', pay_type: 'monthly', is_active: true, component_ids: [1, 3] }, expect.anything());
  });

  it('edit opens filled in from the structure, keeping an inactive component it already has', () => {
    state.detail = {
      id: 5, name: 'Standard Employee', description: 'Everyone', pay_type: 'monthly', is_active: true, created_at: '', updated_at: '', used_in: [],
      lines: [{ component_id: 9, name: 'Old Bonus', kind: 'allowance', calc_type: 'fixed', value: 100, component_active: false }],
    };
    render(<SalaryStructureFormDialog target={{ mode: 'edit', row: { id: 5, name: 'Standard Employee', description: null, pay_type: 'monthly', is_active: true, component_count: 1, allowance_count: 1, deduction_count: 0, contract_count: 0, created_at: '', updated_at: '' } }} onClose={state.onClose} />);
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Standard Employee');
    expect(screen.getByLabelText('Description')).toHaveValue('Everyone');
    expect(screen.getByRole('checkbox', { name: 'Use Old Bonus' })).toBeChecked();
    expect(within(screen.getByRole('region', { name: 'Components' })).getByText('Inactive')).toBeInTheDocument();
  });

  it('has an Active switch (on for a new structure) placed after the description (last field)', () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    const active = screen.getByRole('switch', { name: 'Active' });
    expect(active).toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(active.compareDocumentPosition(screen.getByLabelText('Description')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('turning Active off on a new structure says it won\'t be offered, and saves it inactive', async () => {
    render(<SalaryStructureFormDialog target={{ mode: 'create' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), 'Retired');
    await userEvent.click(screen.getByRole('switch', { name: 'Active' }));
    expect(screen.getByRole('status')).toHaveTextContent("Not used by any contract yet. It won't be offered when you choose a structure for a contract.");
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Retired', is_active: false }), expect.anything());
  });

  it('turning Active off on a structure that contracts use says they keep it', async () => {
    state.detail = {
      id: 5, name: 'Standard Employee', description: null, pay_type: 'monthly', is_active: true, created_at: '', updated_at: '', used_in: [{ count: 31, label: 'contracts' }],
      lines: [],
    };
    render(<SalaryStructureFormDialog target={{ mode: 'edit', row: { id: 5, name: 'Standard Employee', description: null, pay_type: 'monthly', is_active: true, component_count: 0, allowance_count: 0, deduction_count: 0, contract_count: 31, created_at: '', updated_at: '' } }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Active' }));
    expect(screen.getByRole('status')).toHaveTextContent("Used by 31 contracts. They keep this structure and their payslips still use it. It just can't be chosen for new contracts.");
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 5, body: expect.objectContaining({ is_active: false }) }, expect.anything());
  });
});
