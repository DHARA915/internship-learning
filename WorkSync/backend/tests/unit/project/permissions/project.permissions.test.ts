import { describe, expect, it } from 'vitest';
import { FEATURES, MODULES, SYSTEM_ROLES } from '../../../../src/permissions/index.js';

const grantsOf = (roleKey: string) => SYSTEM_ROLES.find((role) => role.key === roleKey)!.grants;
const projectGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('project.'));

describe('project permissions', () => {
  it('is a module after Recruitment with one role-editor row', () => {
    const keys = MODULES.map((moduleEntry) => moduleEntry.key);
    expect(keys.indexOf('project')).toBe(keys.indexOf('recruitment') + 1);
    const features = FEATURES.filter((featureDef) => featureDef.module === 'project').map((featureDef) => featureDef.feature);
    expect(features).toEqual(['project']);
  });

  it('an employee only views the projects they are a member of', () => {
    expect(Object.fromEntries(projectGrants('employee'))).toEqual({ 'project.project.view': 'own' });
  });

  it('a reporting manager also creates and edits their own projects, but cannot delete', () => {
    const managed = Object.fromEntries(projectGrants('reporting_manager'));
    expect(managed).toEqual({ 'project.project.view': 'own', 'project.project.create': 'own', 'project.project.edit': 'own' });
  });

  it('an HR executive manages every project company-wide, but cannot delete', () => {
    const executive = Object.fromEntries(projectGrants('hr_executive'));
    expect(executive).toEqual({ 'project.project.view': 'all', 'project.project.create': 'all', 'project.project.edit': 'all' });
  });

  it('an HR manager holds every project permission, company-wide', () => {
    const all = FEATURES.filter((featureDef) => featureDef.module === 'project').flatMap((featureDef) => featureDef.actions.map((action) => `project.${featureDef.feature}.${action}`));
    const manager = grantsOf('hr_manager');
    expect(all.filter((key) => manager[key] !== 'all')).toEqual([]);
  });
});
