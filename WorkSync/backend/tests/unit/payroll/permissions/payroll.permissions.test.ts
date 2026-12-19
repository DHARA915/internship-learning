import { describe, expect, it } from 'vitest';
import { FEATURES, SYSTEM_ROLES } from '../../../../src/permissions/index.js';

const grantsOf = (roleKey: string) => SYSTEM_ROLES.find((role) => role.key === roleKey)!.grants;
const componentGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('payroll.salary_component.'));

describe('payroll configuration permissions', () => {
  it('has a role-editor row for salary structures, allowances and deductions, payslips and the dashboard, after Contracts', () => {
    const features = FEATURES.filter((featureDef) => featureDef.module === 'payroll').map((featureDef) => featureDef.feature);
    expect(features).toEqual(['contract', 'salary_structure', 'salary_component', 'payslip', 'dashboard', 'payroll_setting']);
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

describe('salary structure permissions', () => {
  it('the HR manager manages them, the HR executive only views, nobody else sees them', () => {
    const structureGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('payroll.salary_structure.'));
    expect(Object.fromEntries(structureGrants('hr_manager'))).toEqual({
      'payroll.salary_structure.view': 'all', 'payroll.salary_structure.create': 'all',
      'payroll.salary_structure.edit': 'all', 'payroll.salary_structure.delete': 'all',
    });
    expect(Object.fromEntries(structureGrants('hr_executive'))).toEqual({ 'payroll.salary_structure.view': 'all' });
    expect(structureGrants('employee')).toEqual([]);
    expect(structureGrants('reporting_manager')).toEqual([]);
  });
});

describe('payroll settings permissions', () => {
  const settingGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('payroll.payroll_setting.'));
  it('the HR manager views and edits, the HR executive only views, nobody else sees them', () => {
    expect(Object.fromEntries(settingGrants('hr_manager'))).toEqual({ 'payroll.payroll_setting.view': 'all', 'payroll.payroll_setting.edit': 'all' });
    expect(Object.fromEntries(settingGrants('hr_executive'))).toEqual({ 'payroll.payroll_setting.view': 'all' });
    expect(settingGrants('employee')).toEqual([]);
  });
});

describe('payslip permissions', () => {
  const payslipGrants = (roleKey: string) => Object.fromEntries(Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('payroll.payslip.')));
  it('an employee sees and downloads only their own, HR executive makes and views all, HR manager also confirms, pays and deletes', () => {
    expect(payslipGrants('employee')).toEqual({ 'payroll.payslip.view': 'own', 'payroll.payslip.export': 'own' });
    expect(payslipGrants('hr_executive')).toEqual({ 'payroll.payslip.view': 'all', 'payroll.payslip.create': 'all', 'payroll.payslip.export': 'all' });
    expect(Object.keys(payslipGrants('hr_manager')).sort()).toEqual(['payroll.payslip.approve', 'payroll.payslip.create', 'payroll.payslip.delete', 'payroll.payslip.export', 'payroll.payslip.view']);
    expect(payslipGrants('reporting_manager')).toEqual({});
  });
});
