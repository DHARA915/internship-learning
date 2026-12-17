import { describe, expect, it } from 'vitest';
import { FEATURES, SYSTEM_ROLES } from '../../../../src/permissions/index.js';

const grantsOf = (roleKey: string) => SYSTEM_ROLES.find((role) => role.key === roleKey)!.grants;
const componentGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('payroll.salary_component.'));

describe('payroll configuration permissions', () => {
  it('has one role-editor row for allowances and deductions, after Contracts', () => {
    const features = FEATURES.filter((featureDef) => featureDef.module === 'payroll').map((featureDef) => featureDef.feature);
    expect(features).toEqual(['contract', 'salary_component']);
  });

  it('the HR manager manages them, the HR executive only views, nobody else sees them', () => {
    expect(Object.fromEntries(componentGrants('hr_manager'))).toEqual({
      'payroll.salary_component.view': 'all', 'payroll.salary_component.create': 'all',
      'payroll.salary_component.edit': 'all', 'payroll.salary_component.delete': 'all',
    });
    expect(Object.fromEntries(componentGrants('hr_executive'))).toEqual({ 'payroll.salary_component.view': 'all' });
    expect(componentGrants('employee')).toEqual([]);
    expect(componentGrants('reporting_manager')).toEqual([]);
  });
});
