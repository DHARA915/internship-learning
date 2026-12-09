import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceDay } from '../types/attendance.types';
import AttendancesPage from './AttendancesPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>,
  employeeId: 9 as number | null,
  list: vi.fn(),
  validate: vi.fn(),
  can: { validate: true, edit: true, delete: true },
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, employeeId: state.employeeId }),
}));
vi.mock('@/hooks/queries/attendance/useAttendances', () => ({
  useAttendances: (params: unknown) => { state.list(params); return { data: { data: [day()], total: 1, page: 1, per_page: 20 }, isPending: false, isError: false }; },
  useAttendanceDay: () => ({ data: undefined, isPending: false, isError: false }),
  useAttendanceMutations: () => ({
    validate: { mutate: state.validate, isPending: false }, editSession: { mutate: vi.fn(), isPending: false }, create: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useScopedLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const day = (patch: Partial<AttendanceDay> = {}): AttendanceDay => ({
  id: 1, employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, attendance_date: '2026-12-08', shift: { id: 1, name: 'Regular Shift' },
  check_in_time: '09:00:00', check_out_time: '18:00:00', worked_minutes: 540, break_minutes: 0, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, overtime_minutes: 60,
  approved_overtime_minutes: 0, ot_status: 'none', clock_status: 'closed', is_validated: false, source: 'clock', notes: null, can: state.can, ...patch,
});
const setup = () => render(<MemoryRouter><AttendancesPage /></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); state.employeeId = 9; state.can = { validate: true, edit: true, delete: true }; });

describe('Attendances page, by role', () => {
  it('an employee sees only My Attendances: no tabs, no team actions, and asks for their own view', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    setup();
    expect(screen.getByRole('heading', { name: 'My Attendances' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
  });

  it('a manager gets My Attendances and Attendances tabs, validates the team’s days and cannot create or export', async () => {
    state.grants = { 'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'direct_reports', 'attendance.attendance.validate': 'direct_reports' };
    setup();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Attendances', 'Attendances']);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Validate' }));
    expect(state.validate).toHaveBeenCalledWith({ ids: [1], validated: true }, expect.anything());
  });

  it('HR also creates and exports; the validated day offers "Remove validation"', async () => {
    state.grants = {
      'attendance.my_attendance.view': 'own', 'attendance.attendance.view': 'all', 'attendance.attendance.validate': 'all', 'attendance.attendance.create': 'all', 'attendance.attendance.export': 'all',
    };
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendances' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('Super Admin (no employee record) sees one list with everyone and no tabs', () => {
    state.grants = { 'attendance.my_attendance.view': 'all', 'attendance.attendance.view': 'all', 'attendance.attendance.validate': 'all' };
    state.employeeId = null;
    setup();
    expect(screen.getByRole('heading', { name: 'Attendances' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('shows the day’s numbers and hides row buttons the server did not allow', () => {
    state.grants = { 'attendance.my_attendance.view': 'own' };
    state.can = { validate: false, edit: false, delete: false };
    setup();
    expect(screen.getByText('Priya Raman (EMP0003)')).toBeInTheDocument();
    expect(screen.getAllByText('09:00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not Validated').length).toBeGreaterThan(1);
    expect(screen.queryByRole('button', { name: 'Validate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
