import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConfigurationPage from '@/modules/payroll/submodules/configuration/pages/ConfigurationPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import type { SalaryComponent } from '@/modules/payroll';

const state = vi.hoisted(() => ({
  grants: new Set<string>(), rows: [] as unknown[], detail: vi.fn(), params: vi.fn(), create: vi.fn(), update: vi.fn(), setActive: vi.fn(), remove: vi.fn(),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => state.grants.has(key) }) }));
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({
  useSalaryComponents: (params: unknown) => { state.params(params); return { data: state.rows, isPending: false, isError: false, error: null, refetch: vi.fn() }; },
  useSalaryComponentMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false },
    setActive: { mutate: state.setActive, isPending: false }, remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('@/modules/payroll/submodules/configuration/services/salaryComponent.service', () => ({ salaryComponentService: { get: (...args: unknown[]) => state.detail(...args) } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const HOUSE_RENT: SalaryComponent = {
  id: 1, name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, description: null, is_active: true, created_at: '2027-02-01T09:00:00Z', updated_at: '2027-02-01T09:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = new Set([P.salaryComponent.view, P.salaryComponent.create, P.salaryComponent.edit, P.salaryComponent.delete]);
  state.rows = [HOUSE_RENT];
  state.detail.mockResolvedValue({ ...HOUSE_RENT, used_in: [] });
});

describe('Payroll Configuration: Allowances and Deductions', () => {
  it('lists the allowances with how each is calculated, and asks the server for that tab only', () => {
    render(<ConfigurationPage />);
    expect(screen.getByText('House Rent Allowance')).toBeInTheDocument();
    expect(screen.getByText('40% of basic')).toBeInTheDocument();
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'allowance' }));
  });

  it('the Deductions tab asks for deductions', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Deductions' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'deduction' }));
  });

  it('the Inactive chip filters, and a second click clears it', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Inactive' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ active: 'false' }));
    await userEvent.click(screen.getByRole('button', { name: 'Inactive' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ active: undefined }));
  });

  it('has an Active switch in the Status column instead of an archive icon, and no question for one no structure uses', async () => {
    render(<ConfigurationPage />);
    expect(screen.queryByRole('button', { name: /Archive|Restore/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive House Rent Allowance' }));
    await waitFor(() => expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything()));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('making a component that salary structures use inactive asks first, and says they keep it', async () => {
    state.detail.mockResolvedValue({ ...HOUSE_RENT, used_in: [{ count: 3, label: 'salary structures' }] });
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive House Rent Allowance' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('"House Rent Allowance" is used by 3 salary structures. They keep using it, and so do their payslips, but it can\'t be added to new salary structures. Make it inactive?');
    expect(state.setActive).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, make inactive' }));
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything());
  });

  it('an inactive component offers Make active, with no question', async () => {
    state.rows = [{ ...HOUSE_RENT, is_active: false }];
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make active House Rent Allowance' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: true }, expect.anything());
  });

  it('deletes only after confirming', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete House Rent Allowance' }));
    expect(state.remove).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Are you sure you want to delete House Rent Allowance?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('a viewer sees the list but no Create, Edit, switch or Delete', () => {
    state.grants = new Set([P.salaryComponent.view]);
    render(<ConfigurationPage />);
    expect(screen.getByText('House Rent Allowance')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Archive|Delete) / })).not.toBeInTheDocument();
  });

  it('opens the details window on a row click', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByText('House Rent Allowance'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('% of basic pay');
  });
});
