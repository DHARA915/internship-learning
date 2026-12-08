import { describe, expect, it } from 'vitest';
import { accessService } from '../../src/services/access/access.service.js';
import { passwordProblem, generateTemporaryPassword } from '../../src/utils/password.js';
import type { ResolvedAccess } from '../../src/types/access/access.types.js';

const actor = (over: Partial<ResolvedAccess> = {}): ResolvedAccess => ({
  employeeId: 7, all: false, roles: [], grants: { 'employee.employee.view': 'all', 'employee.employee.edit': 'direct_reports' },
  fields: { personal: 'edit', sensitive: 'view' }, ...over,
});

describe('accessService', () => {
  it('denies by default and reports scopes', () => {
    const resolvedAccess = actor();
    expect(accessService.scopeOf(resolvedAccess, 'employee.employee.view')).toBe('all');
    expect(accessService.scopeOf(resolvedAccess, 'employee.employee.delete')).toBeNull();
    expect(() => accessService.require(resolvedAccess, 'employee.employee.delete')).toThrow(/permission/);
    expect(accessService.scopeOf(actor({ all: true }), 'anything.at.all')).toBe('all');
  });

  it('prevents privilege escalation: a role can only be granted by someone who already holds all of it', () => {
    const resolvedAccess = actor();
    const same = { grantsAll: false, roles: [], grants: { 'employee.employee.edit': 'own' as const }, fields: { personal: 'view' as const, sensitive: 'hidden' as const } };
    expect(accessService.covers(resolvedAccess, same)).toBe(true);
    expect(accessService.covers(resolvedAccess, { ...same, grants: { 'employee.employee.edit': 'all' } })).toBe(false); // wider scope
    expect(accessService.covers(resolvedAccess, { ...same, grants: { 'employee.employee.delete': 'own' } })).toBe(false); // missing permission
    expect(accessService.covers(resolvedAccess, { ...same, fields: { personal: 'view', sensitive: 'edit' } })).toBe(false); // more field access
    expect(accessService.covers(resolvedAccess, { ...same, grantsAll: true })).toBe(false); // Super Admin
  });

  it('always lets people read their own record', () => {
    const resolvedAccess = actor({ fields: { personal: 'hidden', sensitive: 'hidden' } });
    expect(accessService.fieldAccess(resolvedAccess, 7)).toEqual({ personal: 'view', sensitive: 'view' });
    expect(accessService.fieldAccess(resolvedAccess, 8)).toEqual({ personal: 'hidden', sensitive: 'hidden' });
  });
});

describe('password policy (NIST SP 800-63B-4)', () => {
  it('needs length, not composition rules', () => {
    expect(passwordProblem('Short1!')).toMatch(/at least 15/);
    expect(passwordProblem('correct horse battery staple')).toBeNull();
    expect(passwordProblem('x'.repeat(65))).toMatch(/at most/);
  });

  it('refuses common passwords, sequences and personal details', () => {
    expect(passwordProblem('aaaaaaaaaaaaaaaa')).toMatch(/repeating/);
    expect(passwordProblem('abcdefghijklmnop')).toMatch(/sequences/);
    expect(passwordProblem('Password12345678')).toMatch(/too common/); // a common word plus digits
    expect(passwordProblem('password1234567!')).toMatch(/too common/);
    expect(passwordProblem('olivia-loves-the-sea', ['olivia.bennett'])).toMatch(/name/);
  });

  it('generates random temporary passwords that meet the policy', () => {
    const value = generateTemporaryPassword();
    expect(value).toMatch(/^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
    expect(value).not.toBe(generateTemporaryPassword());
    expect(passwordProblem(value)).toBeNull();
  });
});
