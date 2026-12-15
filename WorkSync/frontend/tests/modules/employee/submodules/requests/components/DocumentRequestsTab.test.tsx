import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentRequestsTab } from '@/modules/employee/submodules/requests/components/DocumentRequestsTab';
import type { DocumentRequest } from '@/modules/employee/submodules/requests/types/documentRequest.types';
import type { RequestTabConfig } from '@/modules/employee/submodules/requests/constants/requests.tabs';

const state = vi.hoisted(() => ({ remove: vi.fn(), usage: vi.fn() }));

vi.mock('@/hooks/queries/auth/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ employeeId: 9, scopeOf: () => 'all', can: () => true }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/useDocumentRequests', () => ({
  useDocumentRequests: () => ({ data: [group], isLoading: false, error: null, refetch: vi.fn() }),
  useDocumentRequestOptions: () => ({ data: undefined }),
  useDocumentRequestMutations: () => ({
    remove: { mutateAsync: state.remove },
    save: { mutateAsync: vi.fn(), isPending: false },
    upload: { mutateAsync: vi.fn(), isPending: false },
    removeFile: { mutateAsync: vi.fn(), isPending: false },
    approve: { mutateAsync: vi.fn(), isPending: false },
    reject: { mutateAsync: vi.fn(), isPending: false },
    requestAgain: { mutateAsync: vi.fn(), isPending: false },
    bulkApprove: { mutateAsync: vi.fn(), isPending: false },
    bulkReject: { mutateAsync: vi.fn(), isPending: false },
    removeItems: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/employee/submodules/requests/services/documentRequest.service', () => ({ documentRequestService: { usage: state.usage } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const employee = { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, is_active: true, department: null, job_position: null };
const group: DocumentRequest = {
  id: 5, title: 'ID Proof', format: 'pdf', max_size_mb: 5, description: null, version: 1, created_by_name: 'Admin', updated_by_name: null, created_at: '2026-01-01',
  can: { edit: true, delete: true },
  items: [{
    id: 21, document_request_id: 5, employee, status: 'requested', file_url: null, file_name: null, mime_type: null, size_bytes: null, issue_date: null, expiry_date: null,
    reject_reason: null, uploaded_by_name: null, uploaded_at: null, decided_by_name: null, decided_at: null, updated_by_name: null, version: 1,
    can: { upload: false, remove_file: false, approve: false, reject: false, request_again: false, delete: false },
  }],
};

const tab: RequestTabConfig = { value: 'document', label: 'Document Requests', title: 'Document Requests', description: '', permission: 'p' };

const render_ = () => render(<QueryClientProvider client={new QueryClient()}><DocumentRequestsTab tab={tab} /></QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); state.remove.mockResolvedValue(1); state.usage.mockResolvedValue({ record_label: 'ID Proof', blocked: [], related: [{ key: 'employees', label: 'Employees', count: 1, items: [{ label: 'Hannah Kim', sublabel: 'Requested' }] }] }); });

describe('DocumentRequestsTab delete confirmation', () => {
  it('shows the employees the whole request would take with it, and deletes only once every acknowledgement is ticked', async () => {
    render_();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for ID Proof' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(state.usage).toHaveBeenCalledWith([5]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('ID Proof');
    expect(dialog).toHaveTextContent('Employees : 1');
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of within(dialog).getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith([5]);
  });
});
