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

  it('an employee views their own projects, moves task status but never creates or deletes one, creates their own milestones and timesheets, and sees their own Dashboard numbers', () => {
    expect(Object.fromEntries(projectGrants('employee'))).toEqual({
      'project.dashboard.view': 'own',
      'project.project.view': 'own',
      'project.task.view': 'own', 'project.task.edit': 'own',
      'project.milestone.view': 'own', 'project.milestone.create': 'own', 'project.milestone.edit': 'own', 'project.milestone.delete': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it('a reporting manager reaches their team\'s projects too (direct_reports), but creates/edits/deletes only their own — who actually may is decided per project in the service layer', () => {
    const managed = Object.fromEntries(projectGrants('reporting_manager'));
    expect(managed).toEqual({
      'project.dashboard.view': 'own',
      'project.project.view': 'direct_reports', 'project.project.create': 'own', 'project.project.edit': 'own', 'project.project.delete': 'own',
      'project.task.view': 'own', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.task.delete': 'own',
      'project.milestone.view': 'own', 'project.milestone.create': 'own', 'project.milestone.edit': 'own', 'project.milestone.delete': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it('an HR executive views everything company-wide, but create/edit follow the same "own" (project-membership) rule as everyone else — they delete their own managed project and its tasks, but never a milestone or timesheet', () => {
    const executive = Object.fromEntries(projectGrants('hr_executive'));
    expect(executive).toEqual({
      'project.dashboard.view': 'all',
      'project.project.view': 'all', 'project.project.create': 'own', 'project.project.edit': 'own', 'project.project.delete': 'own',
      'project.task.view': 'all', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.task.delete': 'own',
      'project.milestone.view': 'all', 'project.milestone.create': 'own', 'project.milestone.edit': 'own',
      'project.timesheet.view': 'all', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own',
    });
  });

  it('an HR manager also deletes, but — the one place in the app HR has no blanket override — only within "own" (project-membership) scope, never "all"', () => {
    const manager = Object.fromEntries(projectGrants('hr_manager'));
    expect(manager).toEqual({
      'project.dashboard.view': 'all',
      'project.project.view': 'all', 'project.project.create': 'own', 'project.project.edit': 'own', 'project.project.delete': 'own',
      'project.task.view': 'all', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.task.delete': 'own',
      'project.milestone.view': 'all', 'project.milestone.create': 'own', 'project.milestone.edit': 'own', 'project.milestone.delete': 'own',
      'project.timesheet.view': 'all', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });
});
