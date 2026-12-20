import { describe, expect, it } from 'vitest';
import { FEATURES, MODULES, SYSTEM_ROLES } from '../../../../src/permissions/index.js';

const grantsOf = (roleKey: string) => SYSTEM_ROLES.find((role) => role.key === roleKey)!.grants;
const projectGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('project.'));

describe('project permissions', () => {
  it('is a module after Recruitment with one role-editor row per submodule', () => {
    const keys = MODULES.map((moduleEntry) => moduleEntry.key);
    expect(keys.indexOf('project')).toBe(keys.indexOf('recruitment') + 1);
    const features = FEATURES.filter((featureDef) => featureDef.module === 'project').map((featureDef) => featureDef.feature);
    expect(features).toEqual(['dashboard', 'project', 'task', 'milestone', 'timesheet']);
  });

  it('an employee only views the projects and milestones they are a member of, may create and edit their tasks, and fully manages their own timesheet entries', () => {
    expect(Object.fromEntries(projectGrants('employee'))).toEqual({
      'project.project.view': 'own', 'project.task.view': 'own', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.milestone.view': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it('a reporting manager also creates and edits their own projects and milestones, holds every task action in them, and (like an employee) only their own timesheet entries', () => {
    const managed = Object.fromEntries(projectGrants('reporting_manager'));
    expect(managed).toEqual({
      'project.project.view': 'own', 'project.project.create': 'own', 'project.project.edit': 'own',
      'project.task.view': 'own', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.task.delete': 'own',
      'project.milestone.view': 'own', 'project.milestone.create': 'own', 'project.milestone.edit': 'own', 'project.milestone.delete': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it('an HR executive manages every project, task, milestone and timesheet entry company-wide, sees the Dashboard, but cannot delete any of them', () => {
    const executive = Object.fromEntries(projectGrants('hr_executive'));
    expect(executive).toEqual({
      'project.dashboard.view': 'all',
      'project.project.view': 'all', 'project.project.create': 'all', 'project.project.edit': 'all',
      'project.task.view': 'all', 'project.task.create': 'all', 'project.task.edit': 'all',
      'project.milestone.view': 'all', 'project.milestone.create': 'all', 'project.milestone.edit': 'all',
      'project.timesheet.view': 'all', 'project.timesheet.create': 'all', 'project.timesheet.edit': 'all',
    });
  });

  it('an HR manager holds every project, task, milestone and timesheet permission, company-wide', () => {
    const all = FEATURES.filter((featureDef) => featureDef.module === 'project').flatMap((featureDef) => featureDef.actions.map((action) => `project.${featureDef.feature}.${action}`));
    const manager = grantsOf('hr_manager');
    expect(all.filter((key) => manager[key] !== 'all')).toEqual([]);
  });
});
