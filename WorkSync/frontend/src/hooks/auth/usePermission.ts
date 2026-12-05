import { useCallback, useMemo } from 'react';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';

/** Permission keys the UI checks, e.g. PERMISSIONS.employee.create (mirrors backend constants/permissions.ts). */
export const PERMISSIONS = {
  employee: {
    view: 'employee.employee.view', create: 'employee.employee.create', edit: 'employee.employee.edit',
    archive: 'employee.employee.archive', delete: 'employee.employee.delete', export: 'employee.employee.export',
  },
  note: { view: 'employee.note.view', create: 'employee.note.create', delete: 'employee.note.delete' },
  document: { view: 'employee.document.view', create: 'employee.document.create', delete: 'employee.document.delete' },
  orgChart: { view: 'employee.org_chart.view' },
  configuration: {
    view: 'employee.configuration.view', create: 'employee.configuration.create',
    edit: 'employee.configuration.edit', delete: 'employee.configuration.delete',
  },
  policy: {
    view: 'employee.policy.view', create: 'employee.policy.create', edit: 'employee.policy.edit',
    publish: 'employee.policy.publish', delete: 'employee.policy.delete',
  },
  faq: { view: 'employee.faq.view', create: 'employee.faq.create', edit: 'employee.faq.edit', delete: 'employee.faq.delete' },
  disciplinaryAction: {
    view: 'employee.disciplinary_action.view', create: 'employee.disciplinary_action.create', edit: 'employee.disciplinary_action.edit',
    delete: 'employee.disciplinary_action.delete', loginBlock: 'employee.disciplinary_action.login_block',
  },
  penalty: { view: 'employee.penalty.view', create: 'employee.penalty.create', edit: 'employee.penalty.edit', delete: 'employee.penalty.delete' },
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
  organization: {
    view: 'settings.organization.view', create: 'settings.organization.create',
    edit: 'settings.organization.edit', delete: 'settings.organization.delete',
  },
  account: { view: 'access.account.view', create: 'access.account.create', edit: 'access.account.edit' },
  role: { view: 'access.role.view', edit: 'access.role.edit' },
} as const;

/** A permission requirement: one key, or any of several keys. */
export type PermissionReq = string | readonly string[];

/**
 * What the signed-in user may do. Hides UI only; the server checks every request.
 *  can(key)        → permission granted (any scope)
 *  scopeOf(key)    → 'own' | 'direct_reports' | … | 'all' | null
 *  isSelf(empId)   → the record is the user's own
 *  reaches(key, empId) → granted for that employee as far as the UI can tell ('own' only on your own record)
 *  fieldAccess(id) → hidden / view / edit per field group on that employee
 */
export function usePermission() {
  const { data } = useCurrentUser();
  const access = data?.access;
  const employeeId = data?.user.employeeId ?? null;

  const scopeOf = useCallback((key: string): Scope | null => (access?.all ? 'all' : (access?.permissions[key] ?? null)), [access]);
  const can = useCallback((req: PermissionReq) => (typeof req === 'string' ? [req] : req).some((k) => scopeOf(k) !== null), [scopeOf]);
  const isSelf = useCallback((id: number | null | undefined) => employeeId !== null && id === employeeId, [employeeId]);
  const reaches = useCallback((key: string, id: number | null | undefined) => {
    const scope = scopeOf(key);
    return scope !== null && (scope !== 'own' || isSelf(id));
  }, [scopeOf, isSelf]);

  return useMemo(() => ({
    can, scopeOf, isSelf, reaches, employeeId,
    isSuperAdmin: !!access?.all,
    roles: access?.roles ?? [],
    fields: (access?.fields ?? { personal: 'hidden', sensitive: 'hidden' }) as Record<FieldGroup, FieldAccess>,
  }), [can, scopeOf, isSelf, reaches, employeeId, access]);
}
