import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PayslipPage from '@/modules/payroll/submodules/payslips/pages/PayslipPage';
import type { PayslipDetail } from '@/modules/payroll';
import { PAYSLIP } from '../components/PayslipDocument.test';

const state = vi.hoisted(() => ({ detail: undefined as unknown, confirm: vi.fn(), makeDraft: vi.fn(), regenerate: vi.fn(), remove: vi.fn(), pdf: vi.fn(), isError: false }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/queries/payroll/usePayslips', () => ({
  usePayslip: () => ({ data: state.isError ? undefined : state.detail, isPending: false, isError: state.isError, error: state.isError ? new Error('This payslip no longer exists. Reload the list to see the current ones.') : null }),
  usePayslipMutations: () => ({
    confirm: { mutate: state.confirm, isPending: false }, makeDraft: { mutate: state.makeDraft, isPending: false }, regenerate: { mutate: state.regenerate, isPending: false },
    remove: { mutate: state.remove, isPending: false }, markPaid: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/payroll/submodules/payslips/services/payslip.service', () => ({ payslipService: { downloadPdf: state.pdf } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const render = () => rtlRender(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/payroll/payslip/1']}><Routes><Route path="/payroll/payslip/:id" element={<PayslipPage />} /><Route path="/payroll/view-payslip" element={<p>The list</p>} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const detail = (status: PayslipDetail['status'], can: Partial<PayslipDetail['can']>): PayslipDetail => ({ ...PAYSLIP, status, can: { ...PAYSLIP.can, ...can } });

/** A mutation that finishes at once, so the confirmation closes as it does in the app. */
const settles = (result: unknown = { done: 1, skipped: [] }) => (_input: unknown, options: { onSuccess?: (value: unknown) => void; onSettled?: () => void }) => { options.onSuccess?.(result); options.onSettled?.(); };

beforeEach(() => {
  vi.clearAllMocks(); state.isError = false; state.pdf.mockResolvedValue(undefined);
  for (const mutate of [state.confirm, state.makeDraft, state.regenerate, state.remove]) mutate.mockImplementation(settles());
});

describe('Payslip page', () => {
  it('an employee sees the statement and only the download', () => {
    state.detail = detail('paid', {});
    render();
    expect(screen.getByRole('article', { name: 'Payslip for November 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download PDF/ })).toBeInTheDocument();
    for (const name of [/Confirm/, /Mark As Paid/, /Make Draft/, /Make Again/, /Delete/]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('a draft offers Confirm, Make Again and Delete, each asking first', async () => {
    state.detail = detail('draft', { confirm: true, regenerate: true, delete: true });
    render();
    await userEvent.click(screen.getByRole('button', { name: /Confirm/ }));
    expect(state.confirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Confirm' }));
    expect(state.confirm).toHaveBeenCalledWith([1], expect.anything());
    await userEvent.click(screen.getByRole('button', { name: /Make Again/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Make Again' }));
    expect(state.regenerate).toHaveBeenCalledWith(1, expect.anything());
    await userEvent.click(screen.getByRole('button', { name: /Delete/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith([1], expect.anything());
  });

  it('a confirmed payslip can be made a draft again or marked as paid', async () => {
    state.detail = detail('confirmed', { make_draft: true, pay: true });
    render();
    await userEvent.click(screen.getByRole('button', { name: /Make Draft/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, Make Draft' }));
    expect(state.makeDraft).toHaveBeenCalledWith([1], expect.anything());
    await userEvent.click(screen.getByRole('button', { name: /Mark As Paid/ }));
    expect(await screen.findByLabelText(/Paid On/)).toBeInTheDocument();
  });

  it('says so, with a way back, when the payslip cannot be opened', async () => {
    state.isError = true;
    render();
    expect(screen.getByRole('alert')).toHaveTextContent('no longer exists');
    await userEvent.click(screen.getByRole('button', { name: /Back to Payslips/ }));
    expect(screen.getByText('The list')).toBeInTheDocument();
  });
});
