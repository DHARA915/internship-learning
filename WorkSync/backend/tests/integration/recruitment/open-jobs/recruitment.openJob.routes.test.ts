import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { openJobRepository } from '../../../../src/repositories/recruitment/recruitment.openJob.repository.js';
import { recruitmentRepository } from '../../../../src/repositories/recruitment/recruitment.recruitment.repository.js';
import { openJobService } from '../../../../src/services/recruitment/recruitment.openJob.service.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.openJob.repository.js', () => ({
  openJobRepository: {
    list: vi.fn(), findById: vi.fn(), codeTaken: vi.fn(), nextCode: vi.fn(), create: vi.fn(), update: vi.fn(), setPublished: vi.fn(), remove: vi.fn(),
    departmentExists: vi.fn(), jobPositionExists: vi.fn(), dueToClose: vi.fn(), closeExpired: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.recruitment.repository.js', () => ({
  recruitmentRepository: { closeOpenForJob: vi.fn(), reopenForJob: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const jobs = vi.mocked(openJobRepository);
const recruitments = vi.mocked(recruitmentRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'recruitment.open_job.view';
const CREATE = 'recruitment.open_job.create';
const EDIT = 'recruitment.open_job.edit';
const DELETE = 'recruitment.open_job.delete';
const PUBLISH = 'recruitment.open_job.publish';

/** Signs in as someone holding exactly these keys (none given = Super Admin). */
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

const JOB = {
  id: 1, title: 'Backend Engineer', code: 'JOB-0001', department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time' as const, location: 'Remote', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000,
  description: 'Build the API', requirements: 'Node, SQL',
  closing_date: '2027-03-01', status: 'draft' as const, is_published: false, published_at: null, created_at: '2027-01-14T09:00:00Z',
};
const FORM = {
  title: 'Backend Engineer', department_id: 1, job_position_id: 2, vacancies: 2, employment_type: 'full_time', status: 'draft',
  location: 'Remote', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000, description: 'Build the API', requirements: 'Node, SQL', closing_date: '2027-03-01',
};

beforeEach(() => {
  vi.clearAllMocks();
  jobs.list.mockResolvedValue({ rows: [JOB], total: 1 });
  jobs.findById.mockResolvedValue(JOB);
  jobs.codeTaken.mockResolvedValue(false);
  jobs.nextCode.mockResolvedValue('JOB-0002');
  jobs.create.mockResolvedValue(1);
  jobs.departmentExists.mockResolvedValue(true);
  jobs.jobPositionExists.mockResolvedValue(true);
  recruitments.closeOpenForJob.mockResolvedValue([]);
  recruitments.reopenForJob.mockResolvedValue([]);
});

describe('Open Jobs: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await signedIn(VIEW)).get('/api/recruitment/open-jobs');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ total: 1, page: 1, per_page: 20 });
    expect(list.body.data[0]).toMatchObject({ title: 'Backend Engineer', code: 'JOB-0001' });
    expect((await (await signedIn(VIEW)).get('/api/recruitment/open-jobs/1')).status).toBe(200);
    expect((await (await signedIn('recruitment.candidate.view')).get('/api/recruitment/open-jobs')).status).toBe(403);
  });

  it('a viewer cannot create, edit, publish or delete', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.post('/api/recruitment/open-jobs').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/recruitment/open-jobs/1').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/recruitment/open-jobs/1/publish').send({ is_published: true })).status).toBe(403);
    expect((await agent.delete('/api/recruitment/open-jobs/1')).status).toBe(403);
    expect(jobs.create).not.toHaveBeenCalled();
    expect(jobs.remove).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(CREATE)).post('/api/recruitment/open-jobs').send(FORM)).status).toBe(201);
    expect((await (await signedIn(EDIT)).put('/api/recruitment/open-jobs/1').send(FORM)).status).toBe(200);
    jobs.findById.mockResolvedValue({ ...JOB, status: 'open' });
    expect((await (await signedIn(PUBLISH)).put('/api/recruitment/open-jobs/1/publish').send({ is_published: true })).status).toBe(200);
    expect((await (await signedIn(DELETE)).delete('/api/recruitment/open-jobs/1')).status).toBe(200);
  });
});

describe('Open Jobs: rules', () => {
  it('creates with a generated code and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post('/api/recruitment/open-jobs').send(FORM);
    expect(res.status).toBe(201);
    expect(jobs.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Backend Engineer', code: 'JOB-0002' }), 5);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('cleans the rich-text description before saving it, and stores an empty editor as nothing', async () => {
    const dirty = '<p>Build the <strong>API</strong></p><script>alert(1)</script><a href="javascript:alert(1)">x</a>';
    await (await signedIn()).post('/api/recruitment/open-jobs').send({ ...FORM, description: dirty });
    const saved = jobs.create.mock.calls[0]![0].description as string;
    expect(saved).toContain('<strong>API</strong>');
    expect(saved).not.toMatch(/script|javascript:/);
    await (await signedIn()).post('/api/recruitment/open-jobs').send({ ...FORM, description: '<p></p>' });
    expect(jobs.create.mock.calls[1]![0].description).toBeNull();
  });

  it('refuses a department or job position that no longer exists', async () => {
    jobs.departmentExists.mockResolvedValue(false);
    const res = await (await signedIn()).post('/api/recruitment/open-jobs').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.department_id).toMatch(/no longer exists/);
    expect(jobs.create).not.toHaveBeenCalled();
  });

  it('refuses a maximum experience below the minimum', async () => {
    const res = await (await signedIn()).post('/api/recruitment/open-jobs').send({ ...FORM, experience_min: 5, experience_max: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.experience_max).toMatch(/cannot be below/);
  });

  it('closing a published job unpublishes it', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'open', is_published: true });
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1').send({ ...FORM, status: 'closed' });
    expect(res.status).toBe(200);
    expect(jobs.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'closed' }), true);
  });

  it('closing a job also closes its own still-open recruitment', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'open' });
    recruitments.closeOpenForJob.mockResolvedValue([9]);
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1').send({ ...FORM, status: 'closed' });
    expect(res.status).toBe(200);
    expect(recruitments.closeOpenForJob).toHaveBeenCalledWith(1);
  });

  it('leaves recruitments alone when the job stays open', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'open' });
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1').send({ ...FORM, status: 'open' });
    expect(res.status).toBe(200);
    expect(recruitments.closeOpenForJob).not.toHaveBeenCalled();
    expect(recruitments.reopenForJob).not.toHaveBeenCalled();
  });

  it('opening a closed or draft job again reopens its own recruitment (the job owns the lifecycle)', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'closed' });
    recruitments.reopenForJob.mockResolvedValue([9]);
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1').send({ ...FORM, status: 'open' });
    expect(res.status).toBe(200);
    expect(recruitments.reopenForJob).toHaveBeenCalledWith(1);
    expect(recruitments.closeOpenForJob).not.toHaveBeenCalled();
  });

  it('refuses to publish a job that is not open', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'draft' });
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1/publish').send({ is_published: true });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/still a draft/);
    expect(jobs.setPublished).not.toHaveBeenCalled();
  });

  it('publishes an open job and records when', async () => {
    jobs.findById.mockResolvedValue({ ...JOB, status: 'open' });
    const res = await (await signedIn()).put('/api/recruitment/open-jobs/1/publish').send({ is_published: true });
    expect(res.status).toBe(200);
    expect(jobs.setPublished).toHaveBeenCalledWith(1, true);
  });

  it('a job that no longer exists answers 404', async () => {
    jobs.findById.mockResolvedValue(undefined);
    expect((await (await signedIn()).get('/api/recruitment/open-jobs/9')).status).toBe(404);
    expect((await (await signedIn()).put('/api/recruitment/open-jobs/9').send(FORM)).status).toBe(404);
    expect((await (await signedIn()).delete('/api/recruitment/open-jobs/9')).status).toBe(404);
  });
});

describe('the auto-close job: jobs past their closing date', () => {
  it('closes every due job and its own open recruitment', async () => {
    jobs.dueToClose.mockResolvedValue([{ id: 1, title: 'Product Designer' }, { id: 2, title: 'Sales Executive' }]);
    recruitments.closeOpenForJob.mockResolvedValueOnce([11]).mockResolvedValueOnce([]);
    const publish = vi.spyOn(liveEvents, 'publish');

    const closed = await openJobService.closeExpired();

    expect(closed).toBe(2);
    expect(jobs.closeExpired).toHaveBeenCalledWith(1);
    expect(jobs.closeExpired).toHaveBeenCalledWith(2);
    expect(recruitments.closeOpenForJob).toHaveBeenCalledWith(1);
    expect(recruitments.closeOpenForJob).toHaveBeenCalledWith(2);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('does nothing, and tells nobody, when no job is due', async () => {
    jobs.dueToClose.mockResolvedValue([]);
    const publish = vi.spyOn(liveEvents, 'publish');

    expect(await openJobService.closeExpired()).toBe(0);
    expect(jobs.closeExpired).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});
