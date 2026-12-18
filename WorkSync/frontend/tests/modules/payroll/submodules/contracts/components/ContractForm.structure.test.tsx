import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractForm } from '@/modules/payroll/submodules/contracts/components/ContractForm';
import type { ContractDetail } from '@/modules/payroll/submodules/contracts/types/contract.types';

const state = vi.hoisted(() => ({ create: vi.fn(), structures: [] as unknown[], preview: undefined as unknown }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { managers: [{ id: 3, name: 'Daniel Nguyen' }], departments: [], jobPositions: [], jobRoles: [], shifts: [], workTypes: [] } }) }));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({
  useSalaryStructureOptions: () => ({ data: state.structures }),
  useCtcPreview: () => ({ data: state.preview, isFetching: false }),
}));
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
  state.preview = undefined;
  state.structures = [
    { id: 2, name: 'Standard Employee', is_active: true, pay_type: 'monthly' }, { id: 3, name: 'Old Structure', is_active: false, pay_type: 'monthly' },
    { id: 4, name: 'Hourly Employee', is_active: true, pay_type: 'hourly' },
  ];
});

describe('Contract form: Salary Structure', () => {
  it('offers the active structures by name, and not the inactive ones, on a new contract', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Standard Employee' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Old Structure/ })).not.toBeInTheDocument();
  });

  it('a contract that already has an inactive structure still shows it, marked archived', async () => {
    const detail = { id: 9, employee_id: 3, salary_structure_id: 3, salary_structure: 'Old Structure', contract_name: 'C', contract_status: 'active', contract_start_date: '2024-01-01', wage_type: 'monthly', pay_frequency: 'monthly', wage: 6500, annual_ctc: 78000,
      daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days', employee_name: 'Daniel Nguyen' } as unknown as ContractDetail;
    render(<ContractForm variant="dialog" detail={detail} onSaved={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: /^Salary Structure/ })).toHaveAttribute('placeholder', 'Old Structure (inactive)');
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Old Structure (inactive)' })).toBeInTheDocument();
  });

  it('offers only the Monthly structures for a Monthly contract', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await openStructures();
    expect(screen.queryByRole('option', { name: 'Hourly Employee' })).not.toBeInTheDocument();
  });

  it('an Hourly contract offers the hourly structures', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Wage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Hourly' }));
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Hourly Employee' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Standard Employee' })).not.toBeInTheDocument();
  });
});

describe('Contract form: Monthly and Hourly', () => {
  it('offers only Monthly and Hourly, and no pay frequency', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.queryByRole('combobox', { name: /^Pay Frequency/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /^Wage Type/ }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Monthly', 'Hourly']);
  });

  it('a monthly contract asks for the annual CTC and the loss-of-pay settings, not an hourly wage or a basic salary', () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.getByLabelText(/^Annual CTC \(per year\)/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Basic Salary/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Monthly CTC/)).not.toBeInTheDocument();
    expect(screen.getByText('Take Loss Of Pay Off Basic Pay')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Hourly Wage/)).not.toBeInTheDocument();
  });

  it('choosing Hourly swaps the annual CTC for the hourly wage and hides the split and loss-of-pay settings', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Wage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Hourly' }));
    expect(screen.getByLabelText(/^Hourly Wage \(per hour\)/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Annual CTC/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Monthly CTC split' })).not.toBeInTheDocument();
    expect(screen.queryByText('Take Loss Of Pay Off Basic Pay')).not.toBeInTheDocument();
  });

  it('shows the monthly split under the structure once the annual CTC and structure are chosen', async () => {
    state.preview = {
      monthly_ctc: 50000, basic: 25000, allowances: 21200, balancing: 9600, employer_contributions: 3800, deductions: 3200, gross: 46200, problem: null,
      lines: [{ kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: '50% of monthly CTC', amount: 25000 }, { kind: 'earning', source: 'balancing', name: 'Special Allowance', rule_text: 'Monthly CTC − basic − allowances − employer contributions', amount: 9600 }],
    };
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Annual CTC/), '600000');
    await openStructures();
    await userEvent.click(await screen.findByRole('option', { name: 'Standard Employee' }));
    const panel = await screen.findByRole('region', { name: 'Monthly CTC split' });
    expect(within(panel).getByText('Special Allowance')).toBeInTheDocument();
    expect(within(panel).getByText(/Check: gross 46,200\.00 \+ employer contributions 3,800\.00 = monthly CTC 50,000\.00/)).toBeInTheDocument();
  });
});
