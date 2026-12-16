import { describe, expect, it } from 'vitest';
import { FEATURES, MODULES, SYSTEM_ROLES } from '../../../../src/permissions/index.js';

const grantsOf = (roleKey: string) => SYSTEM_ROLES.find((role) => role.key === roleKey)!.grants;
const recruitmentGrants = (roleKey: string) => Object.entries(grantsOf(roleKey)).filter(([key]) => key.startsWith('recruitment.'));

describe('recruitment permissions', () => {
  it('is a module after Payroll with one role-editor row per submodule page', () => {
    const keys = MODULES.map((moduleEntry) => moduleEntry.key);
    expect(keys.indexOf('recruitment')).toBe(keys.indexOf('payroll') + 1);
    const features = FEATURES.filter((featureDef) => featureDef.module === 'recruitment').map((featureDef) => featureDef.feature);
    expect(features).toEqual(['dashboard', 'pipeline', 'candidate', 'interview', 'open_recruitment', 'open_job', 'recruitment', 'skill_zone', 'recruitment_config']);
  });

  it('an employee sees only the interviews they are asked to take (and gives feedback), and only the stages they are made a manager of', () => {
    expect(Object.fromEntries(recruitmentGrants('employee'))).toEqual({
      'recruitment.interview.view': 'own', 'recruitment.interview.edit': 'own',
      'recruitment.pipeline.view': 'own', 'recruitment.pipeline.edit': 'own', 'recruitment.candidate.view': 'own',
    });
  });

  it('only the HR manager (and Admin) may choose a recruitment\'s managers', () => {
    expect(grantsOf('hr_manager')['recruitment.recruitment.manage']).toBe('all');
    for (const role of ['employee', 'reporting_manager', 'hr_executive']) expect(grantsOf(role)['recruitment.recruitment.manage']).toBeUndefined();
  });

  it('a reporting manager works the candidates of their own stages, and cannot hire, reject or delete', () => {
    const managed = Object.fromEntries(recruitmentGrants('reporting_manager'));
    expect(managed['recruitment.pipeline.view']).toBe('own');
    expect(managed['recruitment.pipeline.edit']).toBe('own');
    expect(managed['recruitment.candidate.view']).toBe('own');
    expect(managed['recruitment.pipeline.approve']).toBeUndefined();
    expect(managed['recruitment.candidate.delete']).toBeUndefined();
  });

  it('an HR executive runs hiring but cannot delete, hire, reject or configure', () => {
    const executive = Object.fromEntries(recruitmentGrants('hr_executive'));
    for (const key of ['recruitment.open_job.publish', 'recruitment.candidate.create', 'recruitment.interview.create', 'recruitment.recruitment_config.view']) expect(executive[key]).toBe('all');
    for (const key of ['recruitment.candidate.delete', 'recruitment.open_job.delete', 'recruitment.pipeline.approve', 'recruitment.recruitment_config.edit']) expect(executive[key]).toBeUndefined();
  });

  it('an HR manager holds every recruitment permission', () => {
    const all = FEATURES.filter((featureDef) => featureDef.module === 'recruitment').flatMap((featureDef) => featureDef.actions.map((action) => `recruitment.${featureDef.feature}.${action}`));
    const manager = grantsOf('hr_manager');
    expect(all.filter((key) => manager[key] !== 'all')).toEqual([]);
  });
});
