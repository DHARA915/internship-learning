import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { rootReducer } from '@/store/rootReducer';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ContractListPage from '@/modules/payroll/submodules/contracts/pages/ContractListPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({ scope: 'all' as 'own' | 'all', employeeId: null as number | null, grants: new Set<string>(), params: vi.fn(), rows: [] as unknown[] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => state.grants.has(key), scopeOf: () => state.scope, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: { employees: [], departments: [], jobPositions: [], jobRoles: [], companies: [] } }) }));
vi.mock('@/hooks/queries/payroll/useContracts', () => ({
  useContracts: (params: unknown) => { state.params(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, error: null, refetch: vi.fn() }; },
  useContract: () => ({ data: undefined, isPending: false, isError: false, isPlaceholderData: false }),
  useContractMutations: () => ({ setStatus: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
  fetchContractIds: vi.fn(),
}));
vi.mock('@/hooks/queries/payroll/useSalaryStructures', () => ({ useSalaryStructure: () => ({ data: undefined, isPending: false }), useCtcPreview: () => ({ data: undefined, isFetching: false }) }));
vi.mock('@/modules/payroll/submodules/contracts/components/ContractFormDialog', () => ({ ContractFormDialog: () => null }));

// The list keeps its tab, search and filters in the Redux lists slice, so the page is shown inside a store (a new one for each test).
let store = configureStore({ reducer: rootReducer });
const render = (reactElement: ReactElement) => rtlRender(<Provider store={store}><QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider></Provider>);
const contract = (id: number, name: string) => ({
  id, contract_name: name, employee_id: id, employee_name: 'Mia Chen', employee_badge_id: 'EMP0003', employee_photo_url: null, contract_status: 'active', contract_start_date: '2026-01-01', contract_end_date: null,
  wage_type: 'monthly', wage: 5000, annual_basic: 60000, salary_structure: 'Standard Employee', can: { edit: false, delete: false },
});

beforeEach(() => {
  store = configureStore({ reducer: rootReducer });
  vi.clearAllMocks(); state.scope = 'all'; state.employeeId = null; state.rows = [contract(3, 'Mia Chen — Standard')];
  state.grants = new Set([P.contract.view, P.contract.create, P.contract.edit, P.contract.delete, P.contract.export]);
});

describe('Contracts list', () => {
  it('HR gets All Contracts and My Contract tabs: My Contract asks for view=own, opens on every status, and offers nothing to create or change', async () => {
    state.employeeId = 7;
    render(<ContractListPage />);
    expect(screen.getByRole('tab', { name: 'All Contracts' })).toHaveAttribute('aria-selected', 'true');
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team', contract_status: 'draft,active' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'My Contract' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.not.objectContaining({ contract_status: expect.anything() }));
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Select/i })).not.toBeInTheDocument();
  });

  it('the tab HR was on is still there when the page opens again, with its own search', async () => {
    state.employeeId = 7;
    const first = render(<ContractListPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'My Contract' }));
    first.unmount();
    render(<ContractListPage />);
    expect(screen.getByRole('tab', { name: 'My Contract' })).toHaveAttribute('aria-selected', 'true');
  });

  it('an employee has one list and no tabs, and the Super Admin (no employee record) has one list too', () => {
    state.scope = 'own'; state.employeeId = 3; state.grants = new Set([P.contract.view]);
    const first = render(<ContractListPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    first.unmount();
    state.scope = 'all'; state.employeeId = null; state.grants = new Set([P.contract.view, P.contract.create]);
    render(<ContractListPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.params).toHaveBeenLastCalledWith(expect.not.objectContaining({ view: expect.anything() }));
  });
});
