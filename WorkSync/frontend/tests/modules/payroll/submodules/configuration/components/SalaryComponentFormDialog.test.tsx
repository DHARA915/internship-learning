import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalaryComponentFormDialog } from '@/modules/payroll/submodules/configuration/components/SalaryComponentFormDialog';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), onClose: vi.fn() }));
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({
  useSalaryComponentMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); });

describe('Create / update an allowance or deduction', () => {
  it('asks for the name and the value under their fields and sends nothing', async () => {
    render(<SalaryComponentFormDialog target={{ mode: 'create', kind: 'allowance' }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the name')).toBeInTheDocument();
    expect(screen.getByText('Enter the value')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('the type is set by the tab you add from and cannot be changed', () => {
    render(<SalaryComponentFormDialog target={{ mode: 'create', kind: 'deduction' }} onClose={state.onClose} />);
    expect(screen.getByRole('combobox', { name: /^Type/ })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /^Type/ })).toHaveAttribute('placeholder', 'Deduction');
  });

  it('sends the exact payload for a fixed amount', async () => {
    render(<SalaryComponentFormDialog target={{ mode: 'create', kind: 'deduction' }} onClose={state.onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), '  Payroll Tax ');
    await userEvent.type(screen.getByLabelText(/^Amount/), '120');
    await userEvent.type(screen.getByLabelText('Description'), 'Monthly');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(
      { name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120, description: 'Monthly', is_active: true }, expect.anything(),
    );
  });

  it('changing the calculation clears the typed amount or percent, so a fixed price never stays as a percentage', async () => {
    render(<SalaryComponentFormDialog target={{ mode: 'edit', row: {
      id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, description: null, is_active: true, created_at: '', updated_at: '',
    } }} onClose={state.onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Calculation/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Fixed amount' }));
    expect(screen.getByLabelText(/^Amount/)).toHaveValue(null);
  });

  it('edit opens filled in, keeps the type fixed and shows the example for a percent', () => {
    render(<SalaryComponentFormDialog target={{ mode: 'edit', row: {
      id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, description: null, is_active: true, created_at: '', updated_at: '',
    } }} onClose={state.onClose} />);
    expect(screen.getByLabelText(/^Name/)).toHaveValue('House Rent Allowance');
    expect(screen.getByLabelText(/^Percent of Basic Pay/)).toHaveValue(40);
    expect(screen.getByText(/40% of basic = 2,600\.00/)).toBeInTheDocument();
    expect(screen.getByText("The type can't change after it is created.")).toBeInTheDocument();
  });
});
