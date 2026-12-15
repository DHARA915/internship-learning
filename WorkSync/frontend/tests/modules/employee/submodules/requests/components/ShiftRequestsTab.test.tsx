import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShiftRequestsTab } from '@/modules/employee/submodules/requests/components/ShiftRequestsTab';
import type { ShiftRequest } from '@/modules/employee/submodules/requests/types/shiftRequest.types';
import type { RequestTabConfig } from '@/modules/employee/submodules/requests/constants/requests.tabs';

const state = vi.hoisted(() => ({ remove: vi.fn(), usage: vi.fn() }));

vi.mock('@/hooks/queries/auth/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ employeeId: 9, isSelf: () => false, reaches: () => false, scopeOf: () => 'own', can: () => true }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/useShiftRequests', () => ({
  useShiftRequests: () => ({ data: [row], isLoading: false, error: null, refetch: vi.fn() }),
  useShiftRequestOptions: () => ({ data: undefined }),
  useMyShift: () => ({ data: undefined }),
  useShiftRequestComments: () => ({ data: [] }),
  useShiftRequestMutations: () => ({
    remove: { mutateAsync: state.remove },
    approve: { mutateAsync: vi.fn() },
    reject: { mutateAsync: vi.fn() },
    respond: { mutateAsync: vi.fn() },
    bulk: { mutateAsync: vi.fn() },
    comment: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/employee/submodules/requests/services/shiftRequest.service', () => ({ shiftRequestService: { usage: state.usage, exportCsv: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const row: ShiftRequest = {
  id: 7, employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, is_active: true, department: null, job_position: null },
  shift_id: 2, shift_name: 'Night', previous_shift_id: 1, previous_shift_name: 'Day', requested_date: '2026-01-10', requested_till: '2026-01-10',
  is_permanent: false, reallocate: null, partner_response: null, description: 'Covering a colleague', status: 'requested', expired: false, applied: false, reverted: false,
  decided_by_name: null, decided_at: null, created_by_name: 'Hannah Kim',
  can: { approve: false, reject: false, edit: false, delete: true, respond: false, comment: true },
} as ShiftRequest;

const tab: RequestTabConfig = { value: 'shift-request', label: 'Shift Requests', title: 'Shift Requests', description: '', permission: 'p' };

const render_ = () => render(<QueryClientProvider client={new QueryClient()}><ShiftRequestsTab tab={tab} kind="requests" /></QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); state.remove.mockResolvedValue(1); state.usage.mockResolvedValue({ record_label: "Hannah Kim's shift request", blocked: [], related: [{ key: 'comments', label: 'Comments', count: 2, items: [{ label: 'Please approve soon', sublabel: 'Priya Raman' }] }] }); });

describe('ShiftRequestsTab delete confirmation', () => {
  it('shows the comments the request would take with it, and deletes only once every acknowledgement is ticked', async () => {
    render_();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.usage).toHaveBeenCalledWith([7]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent("Hannah Kim's shift request");
    expect(dialog).toHaveTextContent('Comments : 2');
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of within(dialog).getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith([7]);
  });
});
