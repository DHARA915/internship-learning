import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractForm } from '@/modules/payroll/submodules/contracts/components/ContractForm';
import type { ContractDetail } from '@/modules/payroll/submodules/contracts/types/contract.types';

const state = vi.hoisted(() => ({ create: vi.fn(), structures: [] as unknown[], preview: undefined as unknown, fullTime: true, previewBody: undefined as unknown, askedFor: vi.fn() }));
// The server leaves out the viewer and, in HR, everyone they do not look after: the form offers exactly this list.
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: (permission: string) => { state.askedFor(permission); return { data: { employees: [{ id: 3, name: 'Daniel Nguyen' }] } }; } }));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({
  useSalaryStructureOptions: () => ({ data: state.structures }),
  useCtcPreview: (body: unknown) => { state.previewBody = body; return { data: state.preview, isFetching: false }; },
}));
vi.mock('@/hooks/queries/payroll/useContracts', () => ({
  fetchContractDefaults: vi.fn(async () => ({ department_id: 1, job_position_id: 2, job_role_id: null, department: 'Sales', job_position: 'Account Executive', job_role: null, shift_id: null, work_type_id: null, date_joining: '2026-12-09', is_full_time: state.fullTime })),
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
  state.fullTime = true;
  state.structures = [
    { id: 2, name: 'Standard Employee', is_active: true, pay_type: 'monthly' }, { id: 3, name: 'Old Structure', is_active: false, pay_type: 'monthly' },
    { id: 4, name: 'Hourly Employee', is_active: true, pay_type: 'hourly' },
  ];
});

describe('Contract form: Employee', () => {
  it('offers only the people whose contract the viewer may make, asked from the server with the create permission', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(state.askedFor).toHaveBeenLastCalledWith('payroll.contract.create');
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Daniel Nguyen']);
  });

  it('an existing contract keeps showing its own employee when the list no longer has them', () => {
    const detail = { id: 9, employee_id: 40, salary_structure_id: 2, contract_name: 'C', contract_status: 'active', contract_start_date: '2024-01-01', wage_type: 'monthly', employee_name: 'Aisha Okafor',
      daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days' } as unknown as ContractDetail;
    render(<ContractForm variant="dialog" detail={detail} onSaved={vi.fn()} />);
    expect(state.askedFor).toHaveBeenLastCalledWith('payroll.contract.edit');
    expect(screen.getByRole('combobox', { name: /^Employee/ })).toHaveAttribute('placeholder', 'Aisha Okafor');
  });
});

describe('Contract form: Salary Structure', () => {
  it('offers the active structures by name, and not the inactive ones, on a new contract', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await openStructures();
    expect(await screen.findByRole('option', { name: 'Standard Employee' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Old Structure/ })).not.toBeInTheDocument();
  });

  it('a contract that already has an inactive structure still shows it, marked archived', async () => {
    const detail = { id: 9, employee_id: 3, salary_structure_id: 3, salary_structure: 'Old Structure', contract_name: 'C', contract_status: 'active', contract_start_date: '2024-01-01', wage_type: 'monthly', pay_frequency: 'monthly', wage: 6500, annual_basic: 78000,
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

  it('a monthly contract asks for the annual basic salary and the loss-of-pay settings, not an hourly wage or a basic salary', () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.getByLabelText(/^Annual Basic Salary \(per year\)/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Basic Salary/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Monthly Basic/)).not.toBeInTheDocument();
    expect(screen.getByText('Take Loss Of Pay Off Basic Pay')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Hourly Wage/)).not.toBeInTheDocument();
  });

  it('choosing Hourly swaps the annual basic salary for the hourly wage and hides the split and loss-of-pay settings', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Wage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Hourly' }));
    expect(screen.getByLabelText(/^Hourly Wage \(per hour\)/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Annual Basic Salary/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Monthly pay' })).not.toBeInTheDocument();
    expect(screen.queryByText('Take Loss Of Pay Off Basic Pay')).not.toBeInTheDocument();
  });

  it('shows the monthly split under the structure once the annual basic salary and structure are chosen', async () => {
    state.preview = {
      basic: 25000, allowances: 11600, deductions: 3120, gross: 36600, net: 33480, monthly_ctc: 36600, annual_ctc: 439200, employer_lines: [], employer_total: 0, contract_total: null, contract_months: null, problem: null, warning: null,
      lines: [{ kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract basic', amount: 25000 }, { kind: 'earning', source: 'component', name: 'House Rent Allowance', rule_text: '40% of basic', amount: 10000 }],
    };
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Annual Basic Salary/), '300000');
    await openStructures();
    await userEvent.click(await screen.findByRole('option', { name: 'Standard Employee' }));
    const panel = await screen.findByRole('region', { name: 'Monthly pay' });
    expect(within(panel).getByText('House Rent Allowance')).toBeInTheDocument();
    expect(within(panel).getByText('Annualised CTC')).toBeInTheDocument();
    expect(within(panel).getByText('439,200.00')).toBeInTheDocument();
  });

  it('a monthly contract has the Employer contributions box, off until it is chosen; it feeds the preview and the saved payload', async () => {
    state.structures = [{ id: 2, name: 'Standard Employee', is_active: true, pay_type: 'monthly' }];
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    const box = screen.getByRole('checkbox', { name: /Employer contributions \(PF and gratuity\) in CTC/ });
    expect(box).not.toBeChecked();
    await userEvent.type(screen.getByLabelText(/^Annual Basic Salary/), '300000');
    await openStructures();
    await userEvent.click(await screen.findByRole('option', { name: 'Standard Employee' }));
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(state.previewBody).toMatchObject({ annual_basic: 300000, structure_id: 2, employer_contributions: true });
  });

  it('picking a Full-Time employee ticks the box by default; another type leaves it unticked', async () => {
    const { unmount } = render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Daniel Nguyen/ }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Employer contributions/ })).toBeChecked());
    unmount();
    sessionStorage.clear();
    state.fullTime = false;
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Employer contributions/ }));
    expect(screen.getByRole('checkbox', { name: /Employer contributions/ })).toBeChecked();
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Daniel Nguyen/ }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Employer contributions/ })).not.toBeChecked());
  });

  it('shows the joining date after the employee is picked and starts the contract on it, not on the 1st of the month', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.getByLabelText('Joining Date')).toHaveTextContent('-');
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Daniel Nguyen/ }));
    await waitFor(() => expect(screen.getByLabelText('Joining Date')).toHaveTextContent('2026-12-09'));
    expect(screen.getByLabelText(/^Contract start date/)).toHaveValue('2026-12-09');
  });

  it('refuses a start date before the joining date, under the field, and sends nothing', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Daniel Nguyen/ }));
    await waitFor(() => expect(screen.getByLabelText('Joining Date')).toHaveTextContent('2026-12-09'));
    const start = screen.getByLabelText(/^Contract start date/);
    await userEvent.clear(start);
    await userEvent.type(start, '2026-12-01');
    await userEvent.click(screen.getByRole('button', { name: /^Save$/ }));
    expect(await screen.findByText("The contract can't start before the employee joined on 2026-12-09. Start it on 2026-12-09 or later.")).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('an existing contract shows the joining date it came with', () => {
    const detail = { id: 9, employee_id: 3, salary_structure_id: 2, salary_structure: 'Standard Employee', contract_name: 'C', contract_status: 'active', contract_start_date: '2024-01-01', wage_type: 'monthly', pay_frequency: 'monthly',
      annual_basic: 60000, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days', employee_name: 'Daniel Nguyen', employee_joining_date: '2023-11-20' } as unknown as ContractDetail;
    render(<ContractForm variant="dialog" detail={detail} onSaved={vi.fn()} />);
    expect(screen.getByLabelText('Joining Date')).toHaveTextContent('2023-11-20');
  });

  it('the department, job position and role are read-only: shown from the employee after picking them, never typed', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    expect(screen.queryByRole('combobox', { name: /^Department/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Job Position/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Department')).toHaveTextContent('-');
    await userEvent.click(screen.getByRole('combobox', { name: /^Employee/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Daniel Nguyen/ }));
    await waitFor(() => expect(screen.getByLabelText('Department')).toHaveTextContent('Sales'));
    expect(screen.getByLabelText('Job Position')).toHaveTextContent('Account Executive');
    expect(screen.getByLabelText('Job Role')).toHaveTextContent('-');
    expect(screen.queryByLabelText(/^Shift/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Work Type/)).not.toBeInTheDocument();
  });

  it('an hourly contract has no Employer contributions box', async () => {
    render(<ContractForm variant="dialog" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Wage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Hourly' }));
    expect(screen.queryByRole('checkbox', { name: /Employer contributions/ })).not.toBeInTheDocument();
  });
});
