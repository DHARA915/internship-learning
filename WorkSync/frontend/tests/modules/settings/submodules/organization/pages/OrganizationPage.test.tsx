import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrganizationPage from '@/modules/settings/submodules/organization/pages/OrganizationPage';

const state = vi.hoisted(() => ({ remove: vi.fn(), usage: vi.fn() }));

vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: () => true }),
}));
vi.mock('@/hooks/queries/auth/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/settings/useOrganization', () => ({
  useOrganizationList: () => ({ data: [{ id: 1, name: 'Operations' }], isPending: false, isError: false, refetch: vi.fn() }),
  useOrganizationMutations: () => ({
    remove: { mutateAsync: state.remove, isPending: false },
    create: { mutateAsync: vi.fn(), isPending: false },
    update: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/modules/settings/submodules/organization/services/organization.service', () => ({ organizationService: { usage: state.usage } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render_ = (path: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/settings/organization/:type" element={<OrganizationPage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => { vi.clearAllMocks(); state.remove.mockResolvedValue(1); state.usage.mockResolvedValue({ record_label: 'Operations', blocked: [], related: [{ key: 'holidays', label: 'Holidays', count: 1, items: [{ label: 'Founders Day' }] }, { key: 'policies', label: 'Policies', count: 0, items: [] }, { key: 'restricted_periods', label: 'Restricted Periods', count: 0, items: [] }] }); });

describe('OrganizationPage delete confirmation', () => {
  it('for departments, shows the holidays, policies and restricted periods it would come off of, and deletes only once every acknowledgement is ticked', async () => {
    render_('/settings/organization/departments');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Operations' }));
    expect(state.usage).toHaveBeenCalledWith('departments', [1]);
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Operations');
    expect(dialog).toHaveTextContent('Holidays : 1');
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of within(dialog).getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith([1]);
  });

  it('for companies, keeps the plain confirmation (never in a holiday, policy or restricted period audience)', async () => {
    render_('/settings/organization/companies');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Operations' }));
    expect(state.usage).not.toHaveBeenCalled();
    expect(screen.getByText(/Are you sure you want to delete/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Delete Confirmation' })).not.toBeInTheDocument();
  });
});
