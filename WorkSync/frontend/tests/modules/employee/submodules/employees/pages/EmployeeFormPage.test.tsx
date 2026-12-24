import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EmployeeFormPage from '@/modules/employee/submodules/employees/pages/EmployeeFormPage';

const state = vi.hoisted(() => ({ edit: true }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: undefined }), useNextBadge: () => ({ data: 'EMP0032', isPending: false }),
  useEmployee: (id: number | undefined) => ({ data: id ? { employee: { id, photo_url: null }, work: null, bank: null, tag_ids: [], can: { edit: state.edit } } : undefined, isPending: false, isError: false }),
  useEmployeeMutations: () => ({ create: { isPending: false }, update: { isPending: false }, photo: { isPending: false } }),
}));
vi.mock('@/modules/employee/submodules/employees/services/employee.service', () => ({ toFormValues: () => ({}), employeeService: {} }));
vi.mock('@/modules/employee/submodules/employees/components/EmployeeFormWizard', () => ({ EmployeeFormWizard: ({ mode }: { mode: string }) => <p>{`form: ${mode}`}</p> }));

const open = (address: string) => render(
  <MemoryRouter initialEntries={[address]}><Routes><Route path="/new" element={<EmployeeFormPage />} /><Route path="/edit/:id" element={<EmployeeFormPage />} /></Routes></MemoryRouter>,
);
beforeEach(() => { state.edit = true; });

describe('Edit Employee opened by its address', () => {
  it('does not open for a record the viewer may not change (their own, or someone at or above them in HR)', () => {
    state.edit = false;
    open('/edit/7');
    expect(screen.getByRole('heading', { name: /don't have access/ })).toBeInTheDocument();
    expect(screen.queryByText(/^form:/)).not.toBeInTheDocument();
  });

  it('opens for someone the viewer looks after, and for a new employee', () => {
    const first = open('/edit/9');
    expect(screen.getByText('form: edit')).toBeInTheDocument();
    first.unmount();
    open('/new');
    expect(screen.getByText('form: create')).toBeInTheDocument();
  });
});
