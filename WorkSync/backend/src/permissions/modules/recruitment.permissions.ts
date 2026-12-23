import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('recruitment');

// Rows of the role editor, in sidebar order. Each submodule adds its own rows here as it is built.
feature('Dashboard', 'dashboard', 'Recruitment Dashboard (open jobs, applications, hires, funnel, interviews)', ['view']);
feature('Recruitment Pipeline', 'pipeline', 'Recruitment Pipeline (own = stages you manage; edit moves a candidate, approve hires or rejects)', ['view', 'edit', 'approve']);
feature('Candidates', 'candidate', 'Candidates (own = candidates in the stages you manage)', ['view', 'create', 'edit', 'delete', 'export']);
feature('Interviews', 'interview', 'Interviews (own = ones you take; edit = HR reschedules, a panel member gives feedback)', ['view', 'create', 'edit', 'delete']);
feature('Open Recruitments', 'open_recruitment', 'Open Recruitments (applications from the public careers page)', ['view', 'edit', 'delete']);
feature('Open Jobs', 'open_job', 'Open Jobs (the vacancies; publish puts one on the careers page)', ['view', 'create', 'edit', 'delete', 'publish']);
feature('Recruitment', 'recruitment', 'Recruitments (a job, its stages and stage managers; manage = choose who runs it)', ['view', 'create', 'edit', 'delete', 'manage']);
feature('Skill Zone', 'skill_zone', 'Skill Zone (candidates kept for later roles)', ['view', 'create', 'edit', 'delete']);
feature('Configuration', 'recruitment_config', 'Recruitment Configuration (stages, sources, rejection reasons)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. RECRUITMENT_KEYS.candidate.create → 'recruitment.candidate.create'. */
const RECRUITMENT_KEYS = {
  recruitmentDashboard: { view: 'recruitment.dashboard.view' },
  recruitmentPipeline: { view: 'recruitment.pipeline.view', edit: 'recruitment.pipeline.edit', approve: 'recruitment.pipeline.approve' },
  candidate: { view: 'recruitment.candidate.view', create: 'recruitment.candidate.create', edit: 'recruitment.candidate.edit', delete: 'recruitment.candidate.delete', export: 'recruitment.candidate.export' },
  interview: { view: 'recruitment.interview.view', create: 'recruitment.interview.create', edit: 'recruitment.interview.edit', delete: 'recruitment.interview.delete' },
  openRecruitment: { view: 'recruitment.open_recruitment.view', edit: 'recruitment.open_recruitment.edit', delete: 'recruitment.open_recruitment.delete' },
  openJob: { view: 'recruitment.open_job.view', create: 'recruitment.open_job.create', edit: 'recruitment.open_job.edit', delete: 'recruitment.open_job.delete', publish: 'recruitment.open_job.publish' },
  recruitment: { view: 'recruitment.recruitment.view', create: 'recruitment.recruitment.create', edit: 'recruitment.recruitment.edit', delete: 'recruitment.recruitment.delete', manage: 'recruitment.recruitment.manage' },
  skillZone: { view: 'recruitment.skill_zone.view', create: 'recruitment.skill_zone.create', edit: 'recruitment.skill_zone.edit', delete: 'recruitment.skill_zone.delete' },
  recruitmentConfig: { view: 'recruitment.recruitment_config.view', create: 'recruitment.recruitment_config.create', edit: 'recruitment.recruitment_config.edit', delete: 'recruitment.recruitment_config.delete' },
} as const;

/**
 * Who does what. Recruitment data belongs to the company, so HR keys have the scope "all". Two scopes narrow it:
 * "own" on the pipeline and candidates means the stages the person manages, and on interviews the ones they were asked to take.
 * HR executive runs day-to-day hiring; HR manager and Admin (who holds every key) also delete, hire, reject, configure and choose each recruitment's managers (`recruitment.recruitment.manage`).
 * A recruitment manager works every stage of that recruitment; a stage manager works only that stage (both through the "own" scope).
 */
export const recruitmentPermissions: ModuleDef<typeof RECRUITMENT_KEYS> = {
  key: 'recruitment',
  label: 'Recruitment',
  features,
  keys: RECRUITMENT_KEYS,
  ownOrAll: true,
  defaultGrants: {
    // Anyone can be asked to interview a candidate (they see those interviews and add feedback), or be made a stage manager of any stage:
    // they then see and move the candidates of the stages they manage, and nothing else.
    employee: grant('own', [...keysOf('interview', ['view', 'edit']), ...keysOf('pipeline', ['view', 'edit']), ...keysOf('candidate', ['view'])]),
    // A stage manager (usually a reporting manager) works the candidates of their own stages.
    reporting_manager: grant('own', [...keysOf('pipeline', ['view', 'edit']), ...keysOf('candidate', ['view'])]),
    hr_executive: grant('all', [
      ...keysOf('dashboard'), ...keysOf('pipeline', ['view', 'edit']), ...keysOf('candidate', ['view', 'create', 'edit', 'export']), ...keysOf('interview'),
      ...keysOf('open_recruitment', ['view', 'edit']), ...keysOf('open_job', ['view', 'create', 'edit', 'publish']), ...keysOf('recruitment', ['view', 'create', 'edit']),
      ...keysOf('skill_zone', ['view', 'create', 'edit']), ...keysOf('recruitment_config', ['view']),
    ]),
    hr_manager: grant('all', [
      ...keysOf('dashboard'), ...keysOf('pipeline'), ...keysOf('candidate'), ...keysOf('interview'), ...keysOf('open_recruitment'),
      ...keysOf('open_job'), ...keysOf('recruitment'), ...keysOf('skill_zone'), ...keysOf('recruitment_config'),
    ]),
  },
};
