import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DisciplinaryActionsTab } from '@/modules/employee/submodules/policies-discipline/components/disciplinary/DisciplinaryActionsTab';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, rows: [] as unknown[], remove: vi.fn(async () => 1),
  usage: { record_label: 'Verbal Warning', blocked: [], related: [{ key: 'employees', label: 'Employees', count: 1, items: [{ label: 'Jacob Allen', sublabel: 'E11' }] }] } as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/useDisciplinaryActions', () => ({
  useRefreshDisciplinaryOptions: () => vi.fn(),
  useDisciplinaryActions: () => ({ data: state.rows, isLoading: false, error: null, refetch: vi.fn() }),
  useDisciplinaryActionTypes: () => ({ data: [] }),
  useDisciplinaryActionUsage: () => ({ data: state.usage, isPending: false }),
  useDisciplinaryOptions: () => ({ data: undefined, isLoading: false }),
  useDisciplinaryMutations: () => ({
    save: { mutateAsync: vi.fn(), isPending: false },
    removeEmployee: { mutateAsync: vi.fn(), isPending: false },
    remove: { mutateAsync: state.remove, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const TAB = { value: 'disciplinary-actions' as const, label: 'Disciplinary Actions', title: 'Disciplinary Actions', permission: P.disciplinaryAction.view };
const ACTION = {
  id: 5, action_type_id: 1, action_name: 'Verbal Warning', action_type: 'warning' as const, block_login: false, description: 'Late arrival',
  start_date: '2026-12-05', unit_in: null, days: null, hours: null, attachment_url: null, attachment_name: null, created_at: '2026-12-05',
  employee_count: 1, employees: [{ id: 11, name: 'Jacob Allen', badge_id: 'E11', photo_url: null }], can: { edit: true, delete: true },
};

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { [P.disciplinaryAction.view]: 'all', [P.disciplinaryAction.create]: 'all', [P.disciplinaryAction.edit]: 'all', [P.disciplinaryAction.delete]: 'all' };
  state.rows = [ACTION];
});

describe('Disciplinary Actions: delete-confirmation', () => {
  it('shows the employees an action would take with it, and deletes once every acknowledgement is ticked', async () => {
    render(<DisciplinaryActionsTab tab={TAB} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Verbal Warning' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Verbal Warning');
    expect(dialog).toHaveTextContent('Employees : 1');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.remove).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith([5]);
  });

  it('a viewer with only the view key has no Delete action', () => {
    state.grants = { [P.disciplinaryAction.view]: 'all' };
    state.rows = [{ ...ACTION, can: { edit: false, delete: false } }];
    render(<DisciplinaryActionsTab tab={TAB} />);
    expect(screen.queryByRole('button', { name: 'Delete Verbal Warning' })).not.toBeInTheDocument();
  });

  it('HR sees an action about themselves (or someone at or above them) but gets no Edit, Delete or tick box for it', () => {
    state.rows = [ACTION, { ...ACTION, id: 6, action_name: 'Suspension', employees: [{ id: 7, name: 'Olivia Bennett', badge_id: 'E7', photo_url: null }], can: { edit: false, delete: false } }];
    render(<DisciplinaryActionsTab tab={TAB} />);
    expect(screen.getByRole('button', { name: 'Edit Verbal Warning' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Suspension' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Suspension' })).not.toBeInTheDocument();
  });
});
