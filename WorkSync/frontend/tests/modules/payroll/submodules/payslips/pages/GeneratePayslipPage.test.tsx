import { render as rtlRender, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GeneratePayslipPage from '@/modules/payroll/submodules/payslips/pages/GeneratePayslipPage';

const state = vi.hoisted(() => ({ preview: vi.fn(), generate: vi.fn(), navigate: vi.fn() }));
vi.mock('react-router', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), useNavigate: () => state.navigate }));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({
  usePickerEmployees: () => [{ id: 3, name: 'Mia Chen', badge_id: 'EMP0003', photo_url: null }, { id: 4, name: 'Leo Park', badge_id: 'EMP0004', photo_url: null }],
}));
vi.mock('@/hooks/queries/payroll/usePayslips', () => ({
  usePayslipMutations: () => ({ preview: { mutate: state.preview, isPending: false }, generate: { mutate: state.generate, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const ROWS = [
  { employee_id: 3, employee_name: 'Mia Chen', badge_id: 'EMP0003', outcome: 'create', reason: null, gross: 9400, net: 7633.33 },
  { employee_id: 4, employee_name: 'Leo Park', badge_id: 'EMP0004', outcome: 'skip', reason: '2 attendance days are not confirmed yet.', gross: null, net: null },
];
const chooseEmployee = async (name: string) => {
  await userEvent.click(screen.getAllByRole('combobox')[1]!);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(name) }));
  await userEvent.keyboard('{Escape}');
};

beforeEach(() => { vi.clearAllMocks(); });

describe('Generate payslips page', () => {
  it('cannot preview or generate until an employee is chosen, and not generate before a preview', async () => {
    render(<GeneratePayslipPage />);
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Preview/ })).toBeDisabled();
    await chooseEmployee('Mia Chen');
    expect(screen.getByRole('button', { name: /Preview/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled();
    expect(state.preview).not.toHaveBeenCalled();
  });

  it('previews what would happen, with the reason for a skipped employee', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    render(<GeneratePayslipPage />);
    await chooseEmployee('Mia Chen');
    await chooseEmployee('Leo Park');
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(state.preview).toHaveBeenCalledWith({ month: expect.stringMatching(/^\d{4}-\d{2}$/), employee_ids: [3, 4] }, expect.anything());
    expect(await screen.findByText('Will create')).toBeInTheDocument();
    expect(screen.getByText('2 attendance days are not confirmed yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate 1 Payslip' })).toBeEnabled();
  });

  it('generates only what the preview said can be made, then returns to the list', async () => {
    state.preview.mockImplementation((_body: unknown, options: { onSuccess: (rows: unknown[]) => void }) => options.onSuccess(ROWS));
    state.generate.mockImplementation((_body: unknown, options: { onSuccess: (result: unknown) => void }) => options.onSuccess({ created: 1, refreshed: 0, skipped: [] }));
    render(<GeneratePayslipPage />);
    await chooseEmployee('Mia Chen');
    await userEvent.click(screen.getByRole('button', { name: /Preview/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Generate 1 Payslip' }));
    await waitFor(() => expect(state.generate).toHaveBeenCalledWith({ month: expect.any(String), employee_ids: [3] }, expect.anything()));
    expect(state.navigate).toHaveBeenCalledWith('/payroll/view-payslip');
  });
});
