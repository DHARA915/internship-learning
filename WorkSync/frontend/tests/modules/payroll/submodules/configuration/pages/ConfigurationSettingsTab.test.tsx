import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConfigurationPage from '@/modules/payroll/submodules/configuration/pages/ConfigurationPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({ grants: new Set<string>(), save: vi.fn(), settings: { data: { overtime_multiplier: 1.5, employer_pf_percent: 12, gratuity_percent: 4.81, updated_at: '' }, isPending: false } }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => state.grants.has(key) }) }));
vi.mock('@/hooks/queries/payroll/useSalaryComponents', () => ({
  useSalaryComponents: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useSalaryComponentMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, setActive: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/payroll/usePayrollSettings', () => ({
  usePayrollSettings: () => state.settings,
  usePayrollSettingsMutation: () => ({ mutate: state.save, isPending: false }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const confirmSave = async () => userEvent.click(await within(await screen.findByRole('alertdialog')).findByRole('button', { name: 'Save' }));
const openSettings = () => userEvent.click(screen.getByRole('tab', { name: 'Settings' }));

beforeEach(() => { vi.clearAllMocks(); state.grants = new Set([P.salaryComponent.view, P.payrollSetting.view, P.payrollSetting.edit]); });

describe('Payroll Configuration: Settings tab', () => {
  it('shows the tab only to someone who may view the settings', () => {
    state.grants = new Set([P.salaryComponent.view]);
    render(<ConfigurationPage />);
    expect(screen.queryByRole('tab', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('has the same Payroll Configuration heading as the other tabs', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Payroll Configuration' })).toBeInTheDocument();
  });

  it('shows the current multiplier and saves a changed one as a number', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    const field = screen.getByLabelText(/Overtime Pay Multiplier/);
    expect(field).toHaveValue(1.5);
    await userEvent.clear(field);
    await userEvent.type(field, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await confirmSave();
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ overtime_multiplier: 2, employer_pf_percent: 12, gratuity_percent: 4.81 }, expect.anything()));
  });

  it('shows the employer PF and gratuity rates beside the multiplier and saves changed ones as numbers', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    const pf = screen.getByLabelText(/Employer PF/);
    expect(pf).toHaveValue(12);
    expect(screen.getByLabelText(/Gratuity/)).toHaveValue(4.81);
    await userEvent.clear(pf);
    await userEvent.type(pf, '13.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await confirmSave();
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ overtime_multiplier: 1.5, employer_pf_percent: 13.5, gratuity_percent: 4.81 }, expect.anything()));
  });

  it('asks before saving, says what it changes, and sends nothing until the person confirms', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    await userEvent.clear(screen.getByLabelText(/Overtime Pay Multiplier/));
    await userEvent.type(screen.getByLabelText(/Overtime Pay Multiplier/), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/every payslip made or made again from now on/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Payslips already made keep their figures/)).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('cancelling the question saves nothing and keeps what was typed', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    const field = screen.getByLabelText(/Overtime Pay Multiplier/);
    await userEvent.clear(field);
    await userEvent.type(field, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(state.save).not.toHaveBeenCalled();
    expect(field).toHaveValue(2);
  });

  it('refuses a rate above 100 under its field and sends nothing', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    const gratuity = screen.getByLabelText(/Gratuity/);
    await userEvent.clear(gratuity);
    await userEvent.type(gratuity, '101');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/gratuity percent cannot be above 100/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('asks for a valid value under the field and sends nothing', async () => {
    render(<ConfigurationPage />);
    await openSettings();
    const field = screen.getByLabelText(/Overtime Pay Multiplier/);
    await userEvent.clear(field);
    await userEvent.type(field, '9');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/cannot be above 5/)).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('a viewer without edit permission sees the value locked and no Save button', async () => {
    state.grants = new Set([P.salaryComponent.view, P.payrollSetting.view]);
    render(<ConfigurationPage />);
    await openSettings();
    expect(screen.getByLabelText(/Overtime Pay Multiplier/)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});
