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
  useSalaryStructure: () => ({ data: {
    id: 1, name: 'Standard Employee', description: null, is_active: true, basic: 6500, created_at: '', updated_at: '', used_in: [{ count: 2, label: 'contracts' }],
    totals: { allowances: 2900, gross: 9400, deductions: 900, net: 8500 },
    lines: [{ component_id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, value_override: null, effective_value: 40, amount: 2600, component_active: true }],
  } }),
  useSalaryStructureMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false },
    setActive: { mutate: state.setActive, isPending: false }, remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const STRUCTURE = { id: 1, name: 'Standard Employee', description: null, is_active: true, component_count: 4, allowances_total: 2900, deductions_total: 900, created_at: '2027-02-02T09:00:00Z', updated_at: '2027-02-02T09:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = new Set([P.salaryComponent.view, P.salaryStructure.view, P.salaryStructure.create, P.salaryStructure.edit, P.salaryStructure.delete]);
  state.rows = [STRUCTURE];
});

/** Opens the Salary Structures tab. */
const openStructures = () => userEvent.click(screen.getByRole('tab', { name: 'Salary Structures' }));

describe('Payroll Configuration: Salary Structures', () => {
  it('the Salary Structures tab lists each structure with its component count and totals', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
    expect(screen.getByText('2,900.00')).toBeInTheDocument();
    expect(screen.getByText('900.00')).toBeInTheDocument();
  });

  it('the details window works the structure out and says what uses it', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByText('Standard Employee'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Used in 2 contracts');
    expect(within(dialog).getByRole('region', { name: 'Preview' })).toHaveTextContent('Net before loss of pay');
    expect(dialog).toHaveTextContent('40% of basic');
  });

  it('archives straight from the row, and deletes only after confirming', async () => {
    render(<ConfigurationPage />);
    await openStructures();
    await userEvent.click(screen.getByRole('button', { name: 'Archive Standard Employee' }));
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything());
    await userEvent.click(screen.getByRole('button', { name: 'Delete Standard Employee' }));
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('a viewer sees the list but no Create, Edit, Archive or Delete', async () => {
    state.grants = new Set([P.salaryComponent.view, P.salaryStructure.view]);
    render(<ConfigurationPage />);
    await openStructures();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Archive|Delete) / })).not.toBeInTheDocument();
  });

  it('someone who may view only structures gets only that tab', () => {
    state.grants = new Set([P.salaryStructure.view]);
    render(<ConfigurationPage />);
    expect(screen.queryByRole('tab', { name: 'Allowances' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Salary Structures' })).toBeInTheDocument();
    expect(screen.getByText('Standard Employee')).toBeInTheDocument();
  });
});
