import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rootReducer } from '@/store/rootReducer';
import EmployeeListPage from '@/modules/employee/submodules/employees/pages/EmployeeListPage';

const NOTHING = { edit: false, archive: false, delete: false, add_document: false, delete_document: false, create_contract: false, edit_contract: false };
const EVERYTHING = { edit: true, archive: true, delete: true, add_document: true, delete_document: true, create_contract: true, edit_contract: true };
const person = (id: number, name: string, can: object) => ({
  id, badge_id: `EMP000${id}`, first_name: name, last_name: null, full_name: name, email: null, phone: null, is_active: true, photo_url: null, job_position: null, department: null,
  shift: null, work_type: null, employee_type: null, job_role: null, reporting_manager: null, company: null, date_joining: null, can,
});
// The HR Manager (Olivia) is signed in: her own row and the other HR Manager's are the Super Admin's to change.
const rows = [person(7, 'Olivia', NOTHING), person(8, 'Ahmed', EVERYTHING), person(10, 'Jacob', NOTHING)];

vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: () => true }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployees: () => ({ data: { data: rows, total: rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useScopedLookups: () => ({ data: undefined }), useEmployeeUsage: () => ({ data: undefined, isPending: false }), fetchEmployeeIds: vi.fn(),
  useEmployeeMutations: () => ({ remove: { mutate: vi.fn(), isPending: false }, setActive: { mutate: vi.fn(), isPending: false } }),
}));

const open = () => rtlRender(
  <Provider store={configureStore({ reducer: rootReducer })}><QueryClientProvider client={new QueryClient()}><MemoryRouter><EmployeeListPage /></MemoryRouter></QueryClientProvider></Provider>,
);
beforeEach(() => localStorage.clear());

describe('Employees list: who may be changed', () => {
  it('has no Edit, Archive or Delete on your own row or on the row of someone at your level in HR, but still View and Export', () => {
    open();
    for (const name of ['Olivia', 'Jacob']) {
      for (const action of ['Edit', 'Archive', 'Delete']) expect(screen.queryByRole('button', { name: `${action} ${name}` })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: `View ${name}` })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: `Export ${name}` })).toBeInTheDocument();
    }
    for (const action of ['Edit', 'Archive', 'Delete']) expect(screen.getByRole('button', { name: `${action} Ahmed` })).toBeInTheDocument();
  });

  it('the card view follows the same rule in its menu', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Card view' }));
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Olivia' }));
    expect(within(screen.getByRole('menu')).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['View', 'Export']);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Ahmed' }));
    expect(within(screen.getByRole('menu')).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['View', 'Edit', 'Export', 'Archive', 'Delete']);
  });
});
