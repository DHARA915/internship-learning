import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PayslipListPage from '@/modules/payroll/submodules/payslips/pages/PayslipListPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import type { Payslip } from '@/modules/payroll';

const state = vi.hoisted(() => ({ scope: 'all' as 'own' | 'all', employeeId: null as number | null, grants: new Set<string>(), rows: [] as unknown[], navigate: vi.fn(), params: vi.fn(), confirm: vi.fn(), remove: vi.fn(), pdf: vi.fn() }));
vi.mock('react-router', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), useNavigate: () => state.navigate }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => state.grants.has(key), scopeOf: () => state.scope, employeeId: state.employeeId }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: { employees: [{ id: 3, name: 'Mia Chen' }, { id: 4, name: 'Leo Park' }] } }) }));
vi.mock('@/hooks/queries/payroll/usePayslips', () => ({
  usePayslips: (params: unknown) => { state.params(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, error: null, refetch: vi.fn() }; },
  usePayslipMutations: () => ({
    confirm: { mutate: state.confirm, isPending: false }, remove: { mutate: state.remove, isPending: false }, markPaid: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/payroll/submodules/payslips/services/payslip.service', () => ({ payslipService: { downloadPdf: state.pdf } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const NONE = { confirm: false, pay: false, make_draft: false, delete: false, download: true };
const row = (id: number, name: string, status: Payslip['status'], can: Partial<Payslip['can']> = {}): Payslip => ({
  id, employee_id: id, employee_name: name, badge_id: `EMP000${id}`, employee_photo_url: null, department: 'Sales', job_position: 'Rep', period_start: '2026-11-01', period_end: '2026-11-30',
  status, paid_on: status === 'paid' ? '2026-12-02' : null, basic: 6500, gross: 9400, deductions: 900, loss_of_pay_amount: 866.67, net: 7633.33, wage_type: 'monthly', loss_of_pay_days: 4, lost_minutes: 0, can: { ...NONE, ...can },
});

const settles = (_input: unknown, options: { onSettled?: () => void }) => options.onSettled?.();
beforeEach(() => {
  vi.clearAllMocks(); state.grants = new Set([P.payslip.view]); state.rows = []; state.scope = 'all'; state.employeeId = null;
  state.confirm.mockImplementation(settles); state.remove.mockImplementation(settles); state.pdf.mockResolvedValue(undefined);
});

describe('Payslips list', () => {
  it('an employee sees their payslips and can download them, with no Generate and no selection boxes', async () => {
    state.scope = 'own'; state.employeeId = 3;
    state.rows = [row(3, 'Mia Chen', 'paid')];
    render(<PayslipListPage />);
    expect(screen.getByText('Mia Chen (EMP0003)')).toBeInTheDocument();
    expect(screen.getAllByText('Paid').length).toBeGreaterThan(1); // the chip and the row's badge
    expect(screen.queryByRole('button', { name: 'Generate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Select/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: "Download Mia Chen's payslip" }));
    expect(state.pdf).toHaveBeenCalledWith(3);
  });

  it('opens the payslip page when a row is clicked', async () => {
    state.rows = [row(3, 'Mia Chen', 'paid')];
    render(<PayslipListPage />);
    await userEvent.click(screen.getByText('Mia Chen (EMP0003)'));
    expect(state.navigate).toHaveBeenCalledWith('/payroll/payslip/3');
  });

  it('HR with the create permission gets Generate, which opens the generate page', async () => {
    state.grants = new Set([P.payslip.view, P.payslip.create]);
    render(<PayslipListPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }));
    expect(state.navigate).toHaveBeenCalledWith('/payroll/generate-payslip');
  });

  it('shows only the actions each row\'s flags allow, and asks before confirming or deleting', async () => {
    state.grants = new Set([P.payslip.view, P.payslip.approve, P.payslip.delete]);
    state.rows = [row(3, 'Mia Chen', 'draft', { confirm: true, delete: true }), row(4, 'Leo Park', 'confirmed', { pay: true })];
    render(<PayslipListPage />);
    expect(screen.getByRole('button', { name: "Confirm Mia Chen's payslip" })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Confirm Leo Park's payslip" })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Mark Leo Park's payslip as paid" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: "Confirm Mia Chen's payslip" }));
    expect(state.confirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Confirm' }));
    expect(state.confirm).toHaveBeenCalledWith([3], expect.anything());
    await userEvent.click(screen.getByRole('button', { name: "Delete Mia Chen's payslip" }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith([3], expect.anything());
  });

  it('a status chip filters the server request, a second click clears it', async () => {
    render(<PayslipListPage />);
    await userEvent.click(screen.getByRole('button', { name: /Draft/ }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'draft' }));
    await userEvent.click(screen.getByRole('button', { name: /Draft/ }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('an employee never gets a Draft chip: they only see confirmed and paid payslips, and there are no tabs', () => {
    state.scope = 'own'; state.employeeId = 3;
    state.rows = [row(3, 'Mia Chen', 'paid')];
    render(<PayslipListPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draft' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paid' })).toBeInTheDocument();
  });

  it('HR gets All Payslips and My Payslips tabs: My Payslips asks the server for view=own, has no Generate and no Draft chip', async () => {
    state.scope = 'all'; state.employeeId = 7;
    state.grants = new Set([P.payslip.view, P.payslip.create]);
    state.rows = [row(3, 'Mia Chen', 'draft')];
    render(<PayslipListPage />);
    expect(screen.getByRole('tab', { name: 'All Payslips' })).toHaveAttribute('aria-selected', 'true');
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
    expect(screen.getByRole('button', { name: 'Generate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'My Payslips' }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    expect(screen.queryByRole('button', { name: 'Generate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draft' })).not.toBeInTheDocument();
  });

  it('the Super Admin (no employee record) has one list and no tabs', () => {
    state.scope = 'all'; state.employeeId = null;
    state.rows = [row(3, 'Mia Chen', 'draft')];
    render(<PayslipListPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.params).toHaveBeenLastCalledWith(expect.not.objectContaining({ view: expect.anything() }));
  });

  it('the bulk actions are in the Actions menu after Filter, not in the selection bar, and wait until rows are selected', async () => {
    state.grants = new Set([P.payslip.view, P.payslip.approve, P.payslip.delete]);
    state.rows = [row(3, 'Mia Chen', 'draft', { confirm: true, delete: true }), row(4, 'Leo Park', 'draft', { confirm: true, delete: true })];
    render(<PayslipListPage />);
    expect(screen.queryByRole('button', { name: 'Confirm Selected' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'Confirm Selected' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Select (2)' }));
    expect(screen.getByText('selected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm Selected' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Confirm Selected' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Confirm' }));
    expect(state.confirm).toHaveBeenCalledWith([3, 4], expect.anything());
  });
});
