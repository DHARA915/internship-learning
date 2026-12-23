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

  it('an employee views their own projects, moves task status but never creates or deletes one, only ever views a milestone, and sees their own Dashboard numbers', () => {
    expect(Object.fromEntries(projectGrants('employee'))).toEqual({
      'project.dashboard.view': 'own',
      'project.project.view': 'own',
      'project.task.view': 'own', 'project.task.edit': 'own',
      'project.milestone.view': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it('a reporting manager has one list, same as a plain member — no "Team" tab; who actually may edit/delete is decided per project in the service layer', () => {
    const managed = Object.fromEntries(projectGrants('reporting_manager'));
    expect(managed).toEqual({
      'project.dashboard.view': 'own',
      'project.project.view': 'own', 'project.project.create': 'own', 'project.project.edit': 'own', 'project.project.delete': 'own',
      'project.task.view': 'own', 'project.task.create': 'own', 'project.task.edit': 'own', 'project.task.delete': 'own',
      'project.milestone.view': 'own', 'project.milestone.create': 'own', 'project.milestone.edit': 'own', 'project.milestone.delete': 'own',
      'project.timesheet.view': 'own', 'project.timesheet.create': 'own', 'project.timesheet.edit': 'own', 'project.timesheet.delete': 'own',
    });
  });

  it.each(['hr_executive', 'hr_manager'])('%s holds exactly what a reporting manager does: their own projects, nothing company-wide', (role) => {
    const granted = Object.fromEntries(projectGrants(role));
    expect(granted).toEqual(Object.fromEntries(projectGrants('reporting_manager')));
    expect(new Set(Object.values(granted))).toEqual(new Set(['own']));
  });

  it('no role sees every project: that is the Super Admin\'s alone (a role built on another gets the wider of the two, so none of them may)', () => {
    for (const role of SYSTEM_ROLES.filter((systemRole) => !systemRole.grantsAll)) expect(projectGrants(role.key).filter(([, scope]) => scope !== 'own')).toEqual([]);
  });
});
