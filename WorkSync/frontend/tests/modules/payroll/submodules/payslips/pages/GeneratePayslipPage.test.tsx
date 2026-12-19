import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GeneratePayslipPage from '@/modules/payroll/submodules/payslips/pages/GeneratePayslipPage';

const state = vi.hoisted(() => ({ preview: vi.fn(), generate: vi.fn(), navigate: vi.fn(), eligible: [] as { id: number; name: string; badge_id: string | null }[], drafts: [] as { id: number; name: string; badge_id: string | null }[], generated: [] as unknown[] }));
vi.mock('react-router', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), useNavigate: () => state.navigate }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/queries/auth/useCurrentUser', () => ({ useCurrentUser: () => ({ data: { user: { username: 'olivia' } } }) }));
vi.mock('@/hooks/queries/employee/usePickerEmployees', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePickerEmployees: () => [{ id: 3, name: 'Mia Chen', badge_id: 'EMP0003', photo_url: null }, { id: 4, name: 'Leo Park', badge_id: 'EMP0004', photo_url: null }, { id: 5, name: 'No Contract', badge_id: 'EMP0005', photo_url: null }],
}));
vi.mock('@/hooks/queries/payroll/usePayslips', () => ({
  useEligibleEmployees: () => ({ data: { rows: state.eligible, drafts: state.drafts }, isPending: false }),
  usePayslipMutations: () => ({ preview: { mutate: state.preview, isPending: false }, generate: { mutate: state.generate, isPending: false } }),
  usePayslips: () => ({ data: { data: state.generated, total: state.generated.length }, isPending: false }),
  usePayslip: (id: number | null) => ({ data: id === null ? undefined : { id, can: { download: false } }, isPending: false, isError: false }),
}));
vi.mock('@/modules/payroll/submodules/payslips/components/PayslipDocument', () => ({ PayslipDocument: ({ payslip }: { payslip: { id: number } }) => <article>Statement of payslip {payslip.id}</article> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const DAYS = { present: 17, absent: 2, paid_leave: 1, unpaid_leave: 1, week_off: 6, holiday: 1, working: 21, paid: 27, overtime_minutes: 90 };
const ROWS = [
  { employee_id: 3, employee_name: 'Mia Chen', badge_id: 'EMP0003', outcome: 'create', reason: null, gross: 9400, net: 7633.33, days: DAYS },
  { employee_id: 4, employee_name: 'Leo Park', badge_id: 'EMP0004', outcome: 'skip', reason: '2 attendance days are not confirmed yet.', gross: null, net: null, days: { ...DAYS, present: 15, working: 17, paid: 25, overtime_minutes: 0 } },
];
const GENERATED = [{
  id: 11, employee_id: 3, employee_name: 'Mia Chen', badge_id: 'EMP0003', employee_photo_url: null, department: 'Sales', job_position: 'Rep', status: 'draft', period_start: '2026-11-01', period_end: '2026-11-30', paid_on: null,
  basic: 6500, gross: 9400, deductions: 900, loss_of_pay_amount: 866.67, net: 7633.33, wage_type: 'monthly', loss_of_pay_days: 4, lost_minutes: 0, can: {},
}];
const chooseSpecific = async () => {
  await userEvent.click(screen.getByRole('combobox', { name: /^Employees/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Specific employees' }));
};
const chooseEmployee = async (name: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: /^Choose employees/ }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(name) }));
  await userEvent.keyboard('{Escape}');
};

beforeEach(() => {
  vi.clearAllMocks();
  state.eligible = [{ id: 3, name: 'Mia Chen', badge_id: 'EMP0003' }, { id: 4, name: 'Leo Park', badge_id: 'EMP0004' }];
  state.drafts = [];
  state.generated = GENERATED;
});

describe('Generate payslips page: who is offered', () => {
  it('defaults to all active employees who have a contract for the month, and previews exactly them', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    render(<GeneratePayslipPage />);
    expect(screen.getByText(/2 employees have a contract covering/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Choose employees/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(state.preview).toHaveBeenCalledWith({ month: expect.stringMatching(/^\d{4}-\d{2}$/), employee_ids: [3, 4] }, expect.anything());
  });

  it('Specific employees shows the picker, offering only people with a contract for the month', async () => {
    render(<GeneratePayslipPage />);
    await chooseSpecific();
    expect(screen.getByRole('button', { name: /Preview/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: /^Choose employees/ }));
    expect(await screen.findByRole('option', { name: /Mia Chen/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Leo Park/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /No Contract/ })).not.toBeInTheDocument();
  });

  it('previews only the chosen employees in Specific mode', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    render(<GeneratePayslipPage />);
    await chooseSpecific();
    await chooseEmployee('Mia Chen');
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(state.preview).toHaveBeenCalledWith({ month: expect.any(String), employee_ids: [3] }, expect.anything());
  });

  it('says so when nobody has a contract for the month, and does not preview', async () => {
    state.eligible = [];
    render(<GeneratePayslipPage />);
    expect(screen.getByText(/0 employees have a contract covering/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Preview/ })).toBeDisabled();
  });
});

describe('Generate payslips page: the preview', () => {
  it('shows each employee\'s month: present, absent, leave, week off, holiday, working days, paid days and overtime, and why one is skipped', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    render(<GeneratePayslipPage />);
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    for (const header of ['Present', 'Absent', 'Paid Leave', 'Unpaid Leave', 'Week Off', 'Holiday', 'Working Days', 'Paid Days', 'Overtime']) expect(await screen.findByText(header)).toBeInTheDocument();
    const mia = screen.getByText(/Mia Chen \(EMP0003\)/).closest('tr')!;
    for (const value of ['17', '21', '27', '1 h 30 m']) expect(within(mia).getByText(value)).toBeInTheDocument();
    expect(screen.getByText('2 attendance days are not confirmed yet.')).toBeInTheDocument();
    // A skipped row still shows how its month went, not dashes.
    const leo = screen.getByText(/Leo Park \(EMP0004\)/).closest('tr')!;
    for (const value of ['15', '17', '25']) expect(within(leo).getByText(value)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled(); // nothing is ticked yet
  });

  it('only ticked rows are made: Select (N) ticks the ones that can be made, a skipped row cannot be ticked, and Generate sends exactly the ticked', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess([
      ...ROWS, { employee_id: 6, employee_name: 'Zoe Hall', badge_id: 'EMP0006', outcome: 'refresh', reason: null, gross: 8000, net: 7000, days: DAYS },
    ]));
    state.generate.mockImplementation((_body: unknown, options: { onSuccess: (result: unknown) => void }) => options.onSuccess({ created: 1, refreshed: 0, ids: [11], skipped: [] }));
    render(<GeneratePayslipPage />);
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(await screen.findByRole('button', { name: /Select \(2\)/ })).toBeInTheDocument(); // Mia and Zoe, not the skipped Leo
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Leo Park' })); // a skipped row ignores the tick
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Mia Chen' }));
    expect(screen.getByRole('button', { name: 'Generate 1 Payslip' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Generate 1 Payslip' }));
    expect(state.generate).toHaveBeenCalledWith({ month: expect.any(String), employee_ids: [3] }, expect.anything());
  });

  it('All active employees also previews people who already have a draft for the month but are no longer offered, so every draft in the list is accounted for', async () => {
    state.drafts = [{ id: 9, name: 'Old Draft', badge_id: 'EMP0009' }];
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    render(<GeneratePayslipPage />);
    expect(screen.getByText(/1 more employee already has a draft for it/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(state.preview).toHaveBeenCalledWith({ month: expect.any(String), employee_ids: [3, 4, 9] }, expect.anything());
  });
});

describe('Generate payslips page: the result', () => {
  const generateOne = async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    state.generate.mockImplementation((_body: unknown, options: { onSuccess: (result: unknown) => void }) => options.onSuccess({ created: 1, refreshed: 0, ids: [11], skipped: [] }));
    render(<GeneratePayslipPage />);
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Select \(1\)/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Generate 1 Payslip' }));
  };

  it('generates only what the preview said can be made and stays on the page with the payslips just made', async () => {
    await generateOne();
    await waitFor(() => expect(state.generate).toHaveBeenCalledWith({ month: expect.any(String), employee_ids: [3] }, expect.anything()));
    expect(state.navigate).not.toHaveBeenCalled();
    expect(await screen.findByText('Run by olivia')).toBeInTheDocument();
    expect(screen.getByText(/Mia Chen \(EMP0003\)/)).toBeInTheDocument();
    expect(screen.getByText('Needs a look')).toBeInTheDocument();
  });

  it('opens a payslip right there when its row is clicked, without leaving for the Payslips list', async () => {
    await generateOne();
    await userEvent.click(await screen.findByText(/Mia Chen \(EMP0003\)/));
    expect(await screen.findByText('Statement of payslip 11')).toBeInTheDocument();
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('Back To Inputs returns to the form; All Payslips goes to the list only when chosen', async () => {
    await generateOne();
    await userEvent.click(await screen.findByRole('button', { name: /All Payslips/ }));
    expect(state.navigate).toHaveBeenCalledWith('/payroll/view-payslip');
    await userEvent.click(screen.getByRole('button', { name: /Back To Inputs/ }));
    expect(await screen.findByRole('button', { name: /Preview/ })).toBeInTheDocument();
  });
});
