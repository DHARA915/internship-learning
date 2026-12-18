import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractForm } from '@/modules/payroll/submodules/contracts/components/ContractForm';
import type { ContractDetail } from '@/modules/payroll/submodules/contracts/types/contract.types';

const state = vi.hoisted(() => ({ create: vi.fn(), structures: [] as unknown[] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { managers: [{ id: 3, name: 'Daniel Nguyen' }], departments: [], jobPositions: [], jobRoles: [], shifts: [], workTypes: [] } }) }));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({ useSalaryStructureOptions: () => ({ data: state.structures }) }));
vi.mock('@/hooks/queries/payroll/useContracts', () => ({
  fetchContractDefaults: vi.fn(async () => ({ department_id: null, job_position_id: null, job_role_id: null, shift_id: null, work_type_id: null, date_joining: null })),
  useContractMutations: () => ({
    create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: vi.fn(), isPending: false }, document: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const openStructures = () => userEvent.click(screen.getByRole('combobox', { name: /^Salary Structure/ }));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  state.structures = [{ id: 2, name: 'Standard Employee', is_active: true }, { id: 3, name: 'Old Structure', is_active: false }];
});

describe('Contract form: Salary Structure', () => {
  it('offers the active structures by name, and not the inactive ones, on a new contract', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Standard Employee' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Old Structure/ })).not.toBeInTheDocument();
  });

  it('a contract that already has an inactive structure still shows it, marked archived', async () => {
    const detail = { id: 9, employee_id: 3, salary_structure_id: 3, salary_structure: 'Old Structure', contract_name: 'C', contract_status: 'active', contract_start_date: '2024-01-01', wage_type: 'monthly', pay_frequency: 'monthly', wage: 6500,
      daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days', employee_name: 'Daniel Nguyen' } as unknown as ContractDetail;
    render(<ContractForm variant="dialog" detail={detail} onSaved={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: /^Salary Structure/ })).toHaveAttribute('placeholder', 'Old Structure (inactive)');
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Old Structure (inactive)' })).toBeInTheDocument();
  });

  it('is optional: the field has no required mark', () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: /^Salary Structure/ })).not.toBeRequired();
  });
});

describe('Contract form: what payslips cover', () => {
  it('warns when the wage type or pay frequency is not Monthly, and not for a monthly contract', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /^Pay Frequency/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Weekly' }));
    expect(screen.getByRole('note')).toHaveTextContent(/only for contracts with a Monthly wage type and a Monthly pay frequency/);
  });
});
