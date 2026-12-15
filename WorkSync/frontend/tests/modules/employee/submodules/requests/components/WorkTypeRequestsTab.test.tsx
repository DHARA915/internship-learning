import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkTypeRequestsTab } from '@/modules/employee/submodules/requests/components/WorkTypeRequestsTab';
import type { WorkTypeRequest } from '@/modules/employee/submodules/requests/types/workTypeRequest.types';
import type { RequestTabConfig } from '@/modules/employee/submodules/requests/constants/requests.tabs';

const state = vi.hoisted(() => ({ remove: vi.fn(), usage: vi.fn() }));

vi.mock('@/hooks/queries/auth/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ employeeId: 9, isSelf: () => false, reaches: () => false, scopeOf: () => 'own', can: () => true }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/useWorkTypeRequests', () => ({
  useWorkTypeRequests: () => ({ data: [row], isLoading: false, error: null, refetch: vi.fn() }),
  useWorkTypeRequestOptions: () => ({ data: undefined }),
  useMyWorkType: () => ({ data: undefined }),
  useWorkTypeRequestComments: () => ({ data: [] }),
  useWorkTypeRequestMutations: () => ({
    remove: { mutateAsync: state.remove },
    approve: { mutateAsync: vi.fn() },
    reject: { mutateAsync: vi.fn() },
    bulk: { mutateAsync: vi.fn() },
    comment: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/employee/submodules/requests/services/workTypeRequest.service', () => ({ workTypeRequestService: { usage: state.usage, exportCsv: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const row: WorkTypeRequest = {
  id: 11, employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, is_active: true, department: null, job_position: null },
  work_type_id: 2, work_type_name: 'Remote', previous_work_type_id: 1, previous_work_type_name: 'Office', requested_date: '2026-01-10', requested_till: '2026-01-10',
  is_permanent: false, description: 'Working from home', status: 'requested', expired: false, applied: false, reverted: false,
  decided_by_name: null, decided_at: null, created_by_name: 'Hannah Kim',
  can: { approve: false, reject: false, edit: false, delete: true, comment: true },
} as WorkTypeRequest;

const tab: RequestTabConfig = { value: 'work-type', label: 'Work Type Requests', title: 'Work Type Requests', description: '', permission: 'p' };

const render_ = () => render(<QueryClientProvider client={new QueryClient()}><WorkTypeRequestsTab tab={tab} /></QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); state.remove.mockResolvedValue(1); state.usage.mockResolvedValue({ record_label: "Hannah Kim's work type request", blocked: [], related: [{ key: 'comments', label: 'Comments', count: 1, items: [{ label: 'Approved by manager already discussed', sublabel: 'Priya Raman' }] }] }); });

describe('WorkTypeRequestsTab delete confirmation', () => {
  it('shows the comments the request would take with it, and deletes only once every acknowledgement is ticked', async () => {
    render_();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.usage).toHaveBeenCalledWith([11]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent("Hannah Kim's work type request");
    expect(dialog).toHaveTextContent('Comments : 1');
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of within(dialog).getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith([11]);
  });
});
