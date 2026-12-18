import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConfigurationPage from '@/modules/payroll/submodules/configuration/pages/ConfigurationPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({ grants: new Set<string>(), rows: [] as unknown[], params: vi.fn(), setActive: vi.fn(), remove: vi.fn() }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => state.grants.has(key) }) }));
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({
  useSalaryComponents: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useSalaryComponentMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, setActive: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({
  useSalaryStructures: (params: unknown) => { state.params(params); return { data: state.rows, isPending: false, isError: false, error: null, refetch: vi.fn() }; },
  useCtcPreview: () => ({ data: undefined, isFetching: false }),
  useSalaryStructure: () => ({ data: {
    id: 1, name: 'Standard Employee', description: null, pay_type: 'monthly', basic_percent: 50, is_active: true, created_at: '', updated_at: '', used_in: [{ count: 2, label: 'contracts' }],
    lines: [{ component_id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, component_active: true }],
  } }),
  useSalaryStructureMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false },
    setActive: { mutate: state.setActive, isPending: false }, remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const STRUCTURE = { id: 1, name: 'Standard Employee', description: null, pay_type: 'monthly', basic_percent: 50, employer_count: 0, is_active: true, contract_count: 31, component_count: 4, allowance_count: 2, deduction_count: 2, created_at: '2027-02-02T09:00:00Z', updated_at: '2027-02-02T09:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = new Set([P.salaryComponent.view, P.salaryStructure.view, P.salaryStructure.create, P.salaryStructure.edit, P.salaryStructure.delete]);
  state.rows = [STRUCTURE];
});

/** Opens the Salary Structures tab. */
const openStructures = () => userEvent.click(screen.getByRole('tab', { name: 'Salary Structures' }));

describe('Payroll Configuration: Salary Structures', () => {
  it('the Salary Structures tab lists each structure with how many components, allowances and deductions it has', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    const row = screen.getByText('Standard Employee').closest('tr') as HTMLElement;
    expect(within(row).getByText('4')).toBeInTheDocument();
    expect(within(row).getAllByText('2')).toHaveLength(2);
  });

  it('the details window lists the components with their rules (no amounts) and says what uses the structure', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByText('Standard Employee'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Used in 2 contracts');
    expect(within(dialog).getByRole('region', { name: 'Components' })).toHaveTextContent('House Rent Allowance');
    expect(dialog).toHaveTextContent('40% of basic');
    expect(dialog).not.toHaveTextContent('Net before loss of pay');
  });

  it('shows how many contracts use each structure, and calls the status Active or Inactive', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    const row = screen.getByText('Standard Employee').closest('tr') as HTMLElement;
    expect(within(row).getByText('31')).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inactive' })).toBeInTheDocument();
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
  });

  it('making a structure that contracts use inactive asks first, and says they keep using it', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByRole('button', { name: 'Make inactive Standard Employee' }));
    expect(state.setActive).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('"Standard Employee" is used by 31 contracts. They keep using it, but it can\'t be chosen for new contracts. Make it inactive?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, make inactive' }));
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything());
  });

  it('a structure nobody uses is made inactive straight from the row, and an inactive one is made active at once', async () => {
    state.rows = [{ ...STRUCTURE, contract_count: 0 }];
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByRole('button', { name: 'Make inactive Standard Employee' }));
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything());
  });

  it('an inactive structure offers Make active, with no question', async () => {
    state.rows = [{ ...STRUCTURE, is_active: false }];
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByRole('button', { name: 'Make active Standard Employee' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: true }, expect.anything());
  });

  it('deletes only after confirming, and the message points to Make inactive', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByRole('button', { name: 'Delete Standard Employee' }));
    expect(state.remove).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('make it inactive instead');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('a viewer sees the list but no Create, Edit, Archive or Delete', async () => {
    state.grants = new Set([P.salaryComponent.view, P.salaryStructure.view]);
    render(<ConfigurationPage />);
    await openStructures();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Make inactive|Make active|Delete) / })).not.toBeInTheDocument();
  });

  it('someone who may view only structures gets only that tab', () => {
    state.grants = new Set([P.salaryStructure.view]);
    render(<ConfigurationPage />);
    expect(screen.queryByRole('tab', { name: 'Allowances' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Salary Structures' })).toBeInTheDocument();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
  });
});
