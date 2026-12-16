import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { recruitmentRepository } from '../../../../src/repositories/recruitment/recruitment.recruitment.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.recruitment.repository.js', () => ({
  recruitmentRepository: {
    list: vi.fn(), findById: vi.fn(), openJob: vi.fn(), hasRecruitment: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn(), employeesExist: vi.fn(),
    employeesBasicInfo: vi.fn(), activeEmployeesBasicInfo: vi.fn(), openableJobs: vi.fn(), stageTemplates: vi.fn(),
    listStages: vi.fn(), findStageById: vi.fn(), findStageBySequence: vi.fn(), nextStageSequence: vi.fn(), createStage: vi.fn(), updateStage: vi.fn(), removeStage: vi.fn(), reorderStages: vi.fn(),
    stageUsage: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const recruitments = vi.mocked(recruitmentRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'recruitment.recruitment.view';
const CREATE = 'recruitment.recruitment.create';
const EDIT = 'recruitment.recruitment.edit';
const DELETE = 'recruitment.recruitment.delete';
const MANAGE = 'recruitment.recruitment.manage';

async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const RECRUITMENT = {
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, open_job_vacancies: 2, open_job_closing_date: null, open_job_status: 'open' as const, title: 'Backend Engineer',
  description: 'Hiring drive', start_date: '2027-02-01', status: 'open' as const, closed_at: null, manager_ids: [3], stage_count: 2, created_at: '2027-01-15T09:00:00Z',
};
const FORM = { open_job_id: 9, title: 'Backend Engineer', description: 'Hiring drive', start_date: '2027-02-01', manager_ids: [3] };
const EDIT_FORM = { title: 'Backend Engineer', description: 'Hiring drive', start_date: '2027-02-01', manager_ids: [3] };

const STAGE = { id: 1, recruitment_id: 1, name: 'Applied', stage_type: 'initial' as const, sequence: 1, manager_ids: [], created_at: '2027-01-15T09:00:00Z' };
const STAGE_FORM = { name: 'Applied', stage_type: 'initial', manager_ids: [] };

beforeEach(() => {
  vi.clearAllMocks();
  recruitments.list.mockResolvedValue({ rows: [RECRUITMENT], total: 1 });
  recruitments.findById.mockResolvedValue(RECRUITMENT);
  recruitments.openJob.mockResolvedValue({ id: 9, status: 'open', closing_date: null });
  recruitments.hasRecruitment.mockResolvedValue(false);
  recruitments.create.mockResolvedValue(1);
  recruitments.usage.mockResolvedValue({ candidateCount: 0, candidates: [], managerCount: 1, stageCount: 2 });
  recruitments.employeesExist.mockResolvedValue(new Set([3]));
  recruitments.employeesBasicInfo.mockResolvedValue([]);
  recruitments.activeEmployeesBasicInfo.mockResolvedValue([]);
  access.employeesWithPermission.mockResolvedValue({ has: () => true } as unknown as Set<number>);
  recruitments.listStages.mockResolvedValue([STAGE]);
  recruitments.findStageById.mockResolvedValue(STAGE);
  recruitments.findStageBySequence.mockResolvedValue(undefined);
  recruitments.nextStageSequence.mockResolvedValue(2);
  recruitments.createStage.mockResolvedValue(2);
  recruitments.reorderStages.mockResolvedValue(undefined);
  recruitments.stageUsage.mockResolvedValue({ candidateCount: 0, candidates: [], managers: [] });
});

describe('Recruitments: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await signedIn(VIEW)).get('/api/recruitment/recruitments');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ title: 'Backend Engineer' });
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/1')).status).toBe(200);
    expect((await (await signedIn('recruitment.candidate.view')).get('/api/recruitment/recruitments')).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.post('/api/recruitment/recruitments').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/recruitment/recruitments/1').send(EDIT_FORM)).status).toBe(403);
    expect((await agent.delete('/api/recruitment/recruitments/1')).status).toBe(403);
    expect((await agent.post('/api/recruitment/recruitments/1/stages').send(STAGE_FORM)).status).toBe(403);
    expect(recruitments.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(CREATE)).post('/api/recruitment/recruitments').send({ ...FORM, manager_ids: [] })).status).toBe(201);
    expect((await (await signedIn(EDIT)).put('/api/recruitment/recruitments/1').send(EDIT_FORM)).status).toBe(200);
    expect((await (await signedIn(DELETE)).delete('/api/recruitment/recruitments/1')).status).toBe(200);
  });

  it('only someone with the manage key chooses recruitment managers: others may open or edit as long as the managers stay the same', async () => {
    const withManagers = await (await signedIn(CREATE)).post('/api/recruitment/recruitments').send(FORM);
    expect(withManagers.status).toBe(403);
    expect(withManagers.body.message).toMatch(/Only an HR Manager or Admin can choose recruitment managers/);
    expect(recruitments.create).not.toHaveBeenCalled();
    expect((await (await signedIn(CREATE, MANAGE)).post('/api/recruitment/recruitments').send(FORM)).status).toBe(201);

    const changed = await (await signedIn(EDIT)).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, manager_ids: [3, 4] });
    expect(changed.status).toBe(403);
    expect(recruitments.update).not.toHaveBeenCalled();
    expect((await (await signedIn(EDIT)).put('/api/recruitment/recruitments/1').send(EDIT_FORM)).status).toBe(200);
    recruitments.employeesExist.mockResolvedValue(new Set([3, 4]));
    expect((await (await signedIn(EDIT, MANAGE)).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, manager_ids: [3, 4] })).status).toBe(200);
  });

  it('reports what deleting a recruitment would affect, for the delete-confirmation dialog', async () => {
    recruitments.usage.mockResolvedValue({ candidateCount: 2, candidates: [{ name: 'Maria Gomez', email: 'maria@example.com' }], managerCount: 1, stageCount: 3 });
    const res = await (await signedIn(DELETE)).get('/api/recruitment/recruitments/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      record_label: 'Backend Engineer',
      blocked: [{ key: 'candidates', label: 'Candidates', count: 2, items: [{ label: 'Maria Gomez', sublabel: 'maria@example.com' }] }],
      related: [{ key: 'managers', label: 'Recruitment Managers', count: 1 }, { key: 'stages', label: 'Pipeline Stages', count: 3 }],
    });
  });

  it('refuses the usage check without the delete key, and 404s for a recruitment that no longer exists', async () => {
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/1/usage')).status).toBe(403);
    recruitments.findById.mockResolvedValue(undefined);
    expect((await (await signedIn(DELETE)).get('/api/recruitment/recruitments/9/usage')).status).toBe(404);
  });

  it('refuses to delete a recruitment that still has candidates in it, naming how many', async () => {
    recruitments.usage.mockResolvedValue({ candidateCount: 3, candidates: [], managerCount: 0, stageCount: 2 });
    const res = await (await signedIn(DELETE)).delete('/api/recruitment/recruitments/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/"Backend Engineer" still has 3 candidates in it\. Close it instead of deleting it\./);
    expect(recruitments.remove).not.toHaveBeenCalled();
  });
});

describe('Recruitments: rules', () => {
  it('opens a recruitment and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send(FORM);
    expect(res.status).toBe(201);
    expect(recruitments.create).toHaveBeenCalledWith(expect.objectContaining({ open_job_id: 9, title: FORM.title }), [3], 5, undefined);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('refuses a job that is not open', async () => {
    recruitments.openJob.mockResolvedValue({ id: 9, status: 'draft', closing_date: null });
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send(FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/can only be opened for a job that is Open/);
  });

  it('refuses a job that already has a recruitment (open or closed) — a job may have only one, ever', async () => {
    recruitments.hasRecruitment.mockResolvedValue(true);
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send(FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already has a recruitment/);
  });

  it('refuses a manager who no longer exists', async () => {
    recruitments.employeesExist.mockResolvedValue(new Set());
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.manager_ids).toMatch(/no longer exists/);
  });

  it('refuses a start date in the past when opening a recruitment', async () => {
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, start_date: '2020-01-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.start_date).toMatch(/Choose a start date that is today or later/);
  });

  it('refuses a newly chosen past start date on edit, but leaves an unchanged historical one alone', async () => {
    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, start_date: '2020-01-01' });
    const changed = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, start_date: '2020-06-01' });
    expect(changed.status).toBe(422);
    expect(changed.body.errors.start_date).toMatch(/Choose a start date that is today or later/);

    const unchanged = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, start_date: '2020-01-01' });
    expect(unchanged.status).toBe(200);
  });

  it('refuses a start date after the job\'s closing date, on create and on edit', async () => {
    recruitments.openJob.mockResolvedValue({ id: 9, status: 'open', closing_date: '2027-03-01' });
    const created = await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, start_date: '2027-04-01' });
    expect(created.status).toBe(422);
    expect(created.body.errors.start_date).toMatch(/closing date/);

    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, open_job_closing_date: '2027-03-01' });
    const edited = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, start_date: '2027-04-01' });
    expect(edited.status).toBe(422);
    expect(edited.body.errors.start_date).toMatch(/closing date/);

    const onTheDay = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, start_date: '2027-03-01' });
    expect(onTheDay.status).toBe(200);
  });

  it('the Recruitments tab can ask for published jobs only (an unpublished job\'s recruitment is hidden there)', async () => {
    await (await signedIn(VIEW)).get('/api/recruitment/recruitments?published=yes');
    expect(recruitments.list).toHaveBeenLastCalledWith(expect.objectContaining({ published: 'yes' }));
    await (await signedIn(VIEW)).get('/api/recruitment/recruitments');
    expect(recruitments.list).toHaveBeenLastCalledWith(expect.not.objectContaining({ published: 'yes' }));
  });

  it('has no status of its own to edit: whatever status is sent is ignored, the job decides', async () => {
    const res = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, status: 'closed' });
    expect(res.status).toBe(200);
    expect(recruitments.update).toHaveBeenCalledWith(1, { title: 'Backend Engineer', description: 'Hiring drive', start_date: '2027-02-01' }, [3], undefined);
  });

  it('a recruitment that no longer exists answers 404', async () => {
    recruitments.findById.mockResolvedValue(undefined);
    expect((await (await signedIn()).get('/api/recruitment/recruitments/9')).status).toBe(404);
    expect((await (await signedIn()).put('/api/recruitment/recruitments/9').send(EDIT_FORM)).status).toBe(404);
    expect((await (await signedIn()).delete('/api/recruitment/recruitments/9')).status).toBe(404);
  });
});

describe('Recruitments: who the Stage Managers field may offer', () => {
  it('lists every active employee, whatever their role: being a stage manager is what gives them the stage', async () => {
    recruitments.activeEmployeesBasicInfo.mockResolvedValue([{ id: 3, name: 'Priya Rao' }, { id: 8, name: 'Liam Carter' }]);
    const res = await (await signedIn(EDIT)).get('/api/recruitment/recruitments/stage-manager-candidates');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 3, name: 'Priya Rao' }, { id: 8, name: 'Liam Carter' }]);
  });

  it('refuses without the edit key', async () => {
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/stage-manager-candidates')).status).toBe(403);
  });
});

describe('Recruitments: stages', () => {
  it('lists, creates, edits and removes stages behind the recruitment keys', async () => {
    const MIDDLE = { ...STAGE, id: 3, sequence: 2, stage_type: 'test' as const };
    const HIRED = { ...STAGE, id: 2, sequence: 3, stage_type: 'hired' as const };
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/1/stages')).status).toBe(200);

    recruitments.listStages.mockResolvedValue([STAGE, HIRED]);
    recruitments.nextStageSequence.mockResolvedValue(2);
    expect((await (await signedIn(EDIT)).post('/api/recruitment/recruitments/1/stages').send(STAGE_FORM)).status).toBe(201);

    recruitments.listStages.mockResolvedValue([STAGE, MIDDLE, HIRED]);
    recruitments.findStageById.mockResolvedValue(MIDDLE);
    expect((await (await signedIn(EDIT)).put('/api/recruitment/recruitments/stages/3').send({ ...STAGE_FORM, name: 'Interview', stage_type: 'interview', sequence: 2 })).status).toBe(200);

    recruitments.findStageById.mockResolvedValue(MIDDLE);
    expect((await (await signedIn(EDIT)).delete('/api/recruitment/recruitments/stages/3')).status).toBe(200);
  });

  it('refuses a second stage at an order already used', async () => {
    recruitments.findStageBySequence.mockResolvedValue(STAGE);
    const res = await (await signedIn()).post('/api/recruitment/recruitments/1/stages').send({ ...STAGE_FORM, sequence: 1 });
    expect(res.status).toBe(422);
    expect(res.body.errors.sequence).toMatch(/already used by/);
    expect(recruitments.createStage).not.toHaveBeenCalled();
  });

  it('has no fixed order: a stage may come first, last or after "Hired", and the pipeline may have no Initial or Hired stage', async () => {
    recruitments.listStages.mockResolvedValue([{ ...STAGE, sequence: 1, stage_type: 'hired' }]);
    const afterHired = await (await signedIn(EDIT)).post('/api/recruitment/recruitments/1/stages').send({ ...STAGE_FORM, name: 'Offer', stage_type: 'offer', sequence: 2 });
    expect(afterHired.status).toBe(201);
    recruitments.findStageById.mockResolvedValue({ ...STAGE, id: 2, sequence: 2, stage_type: 'hired' });
    const edited = await (await signedIn(EDIT)).put('/api/recruitment/recruitments/stages/2').send({ ...STAGE_FORM, name: 'Interview', stage_type: 'interview', sequence: 2 });
    expect(edited.status).toBe(200);
  });

  it('removes the "Hired" stage, or the last one left, when nobody is in it', async () => {
    recruitments.listStages.mockResolvedValue([{ ...STAGE, id: 2, sequence: 2, stage_type: 'hired' }]);
    recruitments.findStageById.mockResolvedValue({ ...STAGE, id: 2, sequence: 2, stage_type: 'hired' });
    recruitments.stageUsage.mockResolvedValue({ candidateCount: 0, candidates: [], managers: [] });
    expect((await (await signedIn(EDIT)).delete('/api/recruitment/recruitments/stages/2')).status).toBe(200);
    expect(recruitments.removeStage).toHaveBeenCalledWith(2);
  });

  it('a stage that no longer exists answers 404', async () => {
    recruitments.findStageById.mockResolvedValue(undefined);
    expect((await (await signedIn()).put('/api/recruitment/recruitments/stages/9').send(STAGE_FORM)).status).toBe(404);
    expect((await (await signedIn()).delete('/api/recruitment/recruitments/stages/9')).status).toBe(404);
  });

  it('reports what deleting a stage would affect, for the delete-confirmation dialog', async () => {
    recruitments.stageUsage.mockResolvedValue({
      candidateCount: 2, candidates: [{ name: 'Maria Gomez', email: 'maria@example.com' }, { name: 'Noah Bennett', email: 'noah@example.com' }], managers: [{ name: 'Olivia Bennett' }],
    });
    const res = await (await signedIn(EDIT)).get('/api/recruitment/recruitments/stages/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      record_label: 'Applied (Backend Engineer)',
      blocked: [{ key: 'candidates', label: 'Candidates', count: 2, items: [{ label: 'Maria Gomez', sublabel: 'maria@example.com' }, { label: 'Noah Bennett', sublabel: 'noah@example.com' }] }],
      related: [{ key: 'managers', label: 'Stage Managers', count: 1, items: [{ label: 'Olivia Bennett' }] }],
    });
  });

  it('accepts any active employee as a stage manager, with or without Recruitment Pipeline access', async () => {
    access.employeesWithPermission.mockResolvedValue(new Set());
    recruitments.employeesExist.mockResolvedValue(new Set([3]));
    const res = await (await signedIn(EDIT)).post('/api/recruitment/recruitments/1/stages').send({ ...STAGE_FORM, name: 'Screening', stage_type: 'test', manager_ids: [3] });
    expect(res.status).toBe(201);
    expect(recruitments.createStage).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Screening' }), [3]);
  });

  it('refuses a stage manager who is no longer an active employee', async () => {
    recruitments.employeesExist.mockResolvedValue(new Set());
    const res = await (await signedIn(EDIT)).post('/api/recruitment/recruitments/1/stages').send({ ...STAGE_FORM, manager_ids: [3] });
    expect(res.status).toBe(422);
    expect(res.body.errors.manager_ids).toMatch(/no longer exists or is inactive/);
  });

  it('refuses the usage check without the edit key, and 404s for a stage that no longer exists', async () => {
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/stages/1/usage')).status).toBe(403);
    recruitments.findStageById.mockResolvedValue(undefined);
    expect((await (await signedIn(EDIT)).get('/api/recruitment/recruitments/stages/9/usage')).status).toBe(404);
  });

  it('refuses to delete a stage that still has candidates in it, naming how many', async () => {
    recruitments.stageUsage.mockResolvedValue({ candidateCount: 2, candidates: [], managers: [] });
    const res = await (await signedIn(EDIT)).delete('/api/recruitment/recruitments/stages/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/"Applied" still has 2 candidates in it\. Move them to another stage first\./);
    expect(recruitments.removeStage).not.toHaveBeenCalled();
  });
});

describe('Recruitments: dragging stages into a new order', () => {
  const INTERVIEW = { ...STAGE, id: 3, sequence: 2, stage_type: 'interview' as const };
  const HIRED = { ...STAGE, id: 2, sequence: 3, stage_type: 'hired' as const };

  it('puts the stages in the dragged order and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    recruitments.listStages.mockResolvedValue([STAGE, INTERVIEW, HIRED]);
    const res = await (await signedIn(EDIT)).put('/api/recruitment/recruitments/1/stages/reorder').send({ stage_ids: [1, 3, 2] });
    expect(res.status).toBe(200);
    expect(recruitments.reorderStages).toHaveBeenCalledWith(1, [1, 3, 2]);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('needs the edit key', async () => {
    recruitments.listStages.mockResolvedValue([STAGE, INTERVIEW, HIRED]);
    const res = await (await signedIn(VIEW)).put('/api/recruitment/recruitments/1/stages/reorder').send({ stage_ids: [1, 3, 2] });
    expect(res.status).toBe(403);
    expect(recruitments.reorderStages).not.toHaveBeenCalled();
  });

  it('refuses a dragged order whose stage ids no longer match the recruitment\'s current stages', async () => {
    recruitments.listStages.mockResolvedValue([STAGE, INTERVIEW, HIRED]);
    const missing = await (await signedIn()).put('/api/recruitment/recruitments/1/stages/reorder').send({ stage_ids: [1, 3] });
    expect(missing.status).toBe(409);
    expect(missing.body.message).toMatch(/stage list has changed/);

    const foreign = await (await signedIn()).put('/api/recruitment/recruitments/1/stages/reorder').send({ stage_ids: [1, 3, 99] });
    expect(foreign.status).toBe(409);
    expect(recruitments.reorderStages).not.toHaveBeenCalled();
  });

  it('accepts any dragged order, "Hired" first included', async () => {
    recruitments.listStages.mockResolvedValue([STAGE, INTERVIEW, HIRED]);
    const res = await (await signedIn()).put('/api/recruitment/recruitments/1/stages/reorder').send({ stage_ids: [2, 3, 1] });
    expect(res.status).toBe(200);
    expect(recruitments.reorderStages).toHaveBeenCalledWith(1, [2, 3, 1]);
  });

  it('a recruitment that no longer exists answers 404', async () => {
    recruitments.findById.mockResolvedValue(undefined);
    const res = await (await signedIn()).put('/api/recruitment/recruitments/9/stages/reorder').send({ stage_ids: [1] });
    expect(res.status).toBe(404);
  });
});

describe('Recruitments: the pipeline written in the form', () => {
  const PIPELINE = [
    { name: 'Applied', stage_type: 'initial', manager_ids: [] },
    { name: 'Interview', stage_type: 'interview', manager_ids: [3] },
    { name: 'Hired', stage_type: 'hired', manager_ids: [] },
  ];

  it('opens a recruitment with the stages written in the form instead of the templates', async () => {
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, stages: PIPELINE });
    expect(res.status).toBe(201);
    expect(recruitments.create).toHaveBeenCalledWith(expect.anything(), [3], 5, PIPELINE);
  });

  it('refuses a pipeline with no Initial stage, on create and on edit: new candidates would have nowhere to start', async () => {
    const withoutInitial = PIPELINE.slice(1);
    const created = await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, stages: withoutInitial });
    expect(created.status).toBe(422);
    expect(created.body.errors.stages).toMatch(/Initial stage/);
    const edited = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, stages: withoutInitial });
    expect(edited.status).toBe(422);
    expect(recruitments.create).not.toHaveBeenCalled();
    expect(recruitments.update).not.toHaveBeenCalled();
  });

  it('refuses an empty pipeline and a stage manager who is no longer an active employee', async () => {
    expect((await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, stages: [] })).status).toBe(422);
    recruitments.employeesExist.mockResolvedValue(new Set());
    const res = await (await signedIn()).post('/api/recruitment/recruitments').send({ ...FORM, manager_ids: [], stages: PIPELINE });
    expect(res.status).toBe(422);
    expect(res.body.errors.stages).toMatch(/stage managers/);
  });

  it('saves the whole pipeline on edit: kept stages by id, new ones without, in the order sent', async () => {
    recruitments.listStages.mockResolvedValue([STAGE, { ...STAGE, id: 2, name: 'Old', stage_type: 'test' as const, sequence: 2 }]);
    const stages = [{ id: 1, name: 'Applied', stage_type: 'initial', manager_ids: [] }, { name: 'Screening', stage_type: 'test', manager_ids: [] }];
    const res = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, stages });
    expect(res.status).toBe(200);
    expect(recruitments.update).toHaveBeenCalledWith(1, expect.anything(), [3], stages);
  });

  it('refuses a stage id that belongs to another recruitment', async () => {
    const res = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, stages: [{ id: 77, name: 'Applied', stage_type: 'initial', manager_ids: [] }] });
    expect(res.status).toBe(409);
    expect(recruitments.update).not.toHaveBeenCalled();
  });

  it('refuses to remove a stage that still has candidates, naming it', async () => {
    recruitments.listStages.mockResolvedValue([STAGE, { ...STAGE, id: 2, name: 'Interview', stage_type: 'interview' as const, sequence: 2 }]);
    recruitments.stageUsage.mockImplementation((stageId: number) => Promise.resolve({ candidateCount: stageId === 2 ? 3 : 0, candidates: [], managers: [] }));
    const res = await (await signedIn()).put('/api/recruitment/recruitments/1').send({ ...EDIT_FORM, stages: [{ id: 1, name: 'Applied', stage_type: 'initial', manager_ids: [] }] });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/"Interview" still has 3 candidates in it, so it can't be removed/);
    expect(recruitments.update).not.toHaveBeenCalled();
  });
});

describe('Recruitments: form options for Open Recruitment', () => {
  it('lists the open jobs without a recruitment and the stage templates, for whoever may open one', async () => {
    recruitments.openableJobs.mockResolvedValue([{ id: 9, title: 'Backend Engineer', vacancies: 2, closing_date: '2027-03-01', is_published: true }]);
    recruitments.stageTemplates.mockResolvedValue([{ name: 'Applied', stage_type: 'initial' }]);
    const res = await (await signedIn(CREATE)).get('/api/recruitment/recruitments/form-options');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ jobs: [{ id: 9, title: 'Backend Engineer', vacancies: 2, closing_date: '2027-03-01', is_published: true }], stage_templates: [{ name: 'Applied', stage_type: 'initial' }] });
  });

  it('is refused without the create key', async () => {
    expect((await (await signedIn(VIEW)).get('/api/recruitment/recruitments/form-options')).status).toBe(403);
  });
});

