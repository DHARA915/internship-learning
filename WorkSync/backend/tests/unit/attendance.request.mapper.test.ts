import { describe, expect, it } from 'vitest';
import { mayDecide, toRequest } from '../../src/services/attendance/attendance.request.mapper.js';
import type { RequestRow } from '../../src/repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../src/types/access/access.types.js';

const access = (employeeId: number | null, grants: Record<string, string>, all = false): ResolvedAccess =>
  ({ employeeId, all, roles: [], grants: grants as never, fields: { personal: 'hidden', sensitive: 'hidden' } });
const row = (patch: Partial<RequestRow> = {}): RequestRow => ({
  id: 1, employee_id: 9, employee_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, attendance_date: '2026-12-08', kind: 'attendance', activity_id: null,
  requested_in: new Date('2026-12-08T09:00:00Z'), requested_out: new Date('2026-12-08T18:00:00Z'), overtime_minutes: 0, description: 'x', status: 'requested',
  decided_by: null, decided_at: null, decision_reason: null, created_at: new Date('2026-12-09T08:00:00Z'), decided_by_name: null, shift_id: 1, shift_name: 'Regular',
  worked_minutes: 480, minimum_minutes: 480, day_overtime_minutes: 0, ...patch,
});
const EMPLOYEE = access(9, { 'attendance.request.view': 'own', 'attendance.request.create': 'own', 'attendance.request.edit': 'own', 'attendance.request.delete': 'own' });
const MANAGER = access(2, { 'attendance.request.view': 'direct_reports', 'attendance.request.approve': 'direct_reports', 'attendance.attendance.approve_ot': 'direct_reports' });
const APPROVER_WITHOUT_OT = access(2, { 'attendance.request.approve': 'direct_reports' });

describe('who may decide a request', () => {
  it('a manager decides a waiting request of someone else', () => {
    expect(mayDecide(MANAGER, row())).toBe(true);
    expect(mayDecide(MANAGER, row({ kind: 'overtime' }))).toBe(true);
  });
  it('nobody decides their own request, except Super Admin', () => {
    expect(mayDecide(access(9, { 'attendance.request.approve': 'all' }), row())).toBe(false);
    expect(mayDecide(access(9, {}, true), row())).toBe(true);
  });
  it('a decided request cannot be decided again', () => {
    expect(mayDecide(MANAGER, row({ status: 'approved' }))).toBe(false);
    expect(mayDecide(MANAGER, row({ status: 'rejected' }))).toBe(false);
  });
  it('overtime also needs the overtime approval; a plain correction does not', () => {
    expect(mayDecide(APPROVER_WITHOUT_OT, row())).toBe(true);
    expect(mayDecide(APPROVER_WITHOUT_OT, row({ kind: 'overtime' }))).toBe(false);
  });
  it('an employee without the approve permission never decides', () => {
    expect(mayDecide(EMPLOYEE, row({ employee_id: 3 }))).toBe(false);
  });
});

describe('what a row lets the viewer do', () => {
  it('the employee edits and deletes their own waiting request', () => {
    expect(toRequest(row(), EMPLOYEE).can).toEqual({ edit: true, delete: true, approve: false, reject: false });
  });
  it('after the decision the employee can do nothing with it', () => {
    expect(toRequest(row({ status: 'approved' }), EMPLOYEE).can).toEqual({ edit: false, delete: false, approve: false, reject: false });
    expect(toRequest(row({ status: 'rejected' }), EMPLOYEE).can).toEqual({ edit: false, delete: false, approve: false, reject: false });
  });
  it('a manager sees approve / reject on the team’s request, and no edit', () => {
    expect(toRequest(row(), MANAGER).can).toEqual({ edit: false, delete: false, approve: true, reject: true });
  });
  it('delete on someone else’s request needs a delete permission beyond "own" (HR), never for a manager who holds only the employee’s own delete', () => {
    const managerAsEmployee = access(2, { ...MANAGER.grants, 'attendance.request.delete': 'own' });
    const hr = access(7, { 'attendance.request.view': 'all', 'attendance.request.delete': 'all' });
    expect(toRequest(row({ status: 'rejected' }), managerAsEmployee).can.delete).toBe(false);
    expect(toRequest(row({ status: 'requested' }), managerAsEmployee).can.delete).toBe(false);
    expect(toRequest(row({ status: 'rejected' }), hr).can.delete).toBe(true);
    expect(toRequest(row({ status: 'requested' }), hr).can.delete).toBe(true);
    expect(toRequest(row({ status: 'approved' }), hr).can.delete).toBe(false);
  });
  it('the manager still deletes their own waiting request', () => {
    const managerAsEmployee = access(2, { ...MANAGER.grants, 'attendance.request.delete': 'own' });
    expect(toRequest(row({ employee_id: 2 }), managerAsEmployee).can.delete).toBe(true);
    expect(toRequest(row({ employee_id: 2, status: 'rejected' }), managerAsEmployee).can.delete).toBe(false);
  });
  it('shows the times in the company zone, and an overtime request has none', () => {
    expect(toRequest(row(), EMPLOYEE)).toMatchObject({ check_in_time: expect.stringMatching(/^\d\d:\d\d$/), check_out_date: '2026-12-08', overtime_minutes: 0 });
    expect(toRequest(row({ kind: 'overtime', requested_in: null, requested_out: null, overtime_minutes: 90 }), EMPLOYEE)).toMatchObject({ kind: 'overtime', check_in_time: null, overtime_minutes: 90 });
  });
});
