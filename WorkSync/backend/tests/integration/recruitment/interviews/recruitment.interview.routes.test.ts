import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { recruitmentRepository } from '../../../../src/repositories/recruitment/recruitment.recruitment.repository.js';
import { interviewRepository } from '../../../../src/repositories/recruitment/recruitment.interview.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.recruitment.repository.js', () => ({
  recruitmentRepository: { employeesExist: vi.fn() },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.interview.repository.js', () => ({
  interviewRepository: { list: vi.fn(), findById: vi.fn(), candidate: vi.fn(), create: vi.fn(), update: vi.fn(), updateFeedback: vi.fn(), isPanelist: vi.fn(), remove: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const recruitments = vi.mocked(recruitmentRepository);
const interviews = vi.mocked(interviewRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'recruitment.interview.view';
const CREATE = 'recruitment.interview.create';
const EDIT = 'recruitment.interview.edit';
const DELETE = 'recruitment.interview.delete';

async function signedIn(scope: 'all' | 'own', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const allScope = (...keys: string[]) => signedIn('all', ...keys);
const ownScope = (...keys: string[]) => signedIn('own', ...keys);

const FUTURE = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
const INTERVIEW = {
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: FUTURE, mode: 'video', location: 'https://meet', status: 'scheduled', rating: null, feedback: null, panelist_ids: [7], panelist_names: 'Olivia Admin', created_at: '',
};

beforeEach(() => {
  vi.clearAllMocks();
  recruitments.employeesExist.mockResolvedValue(new Set([7]));
  interviews.list.mockResolvedValue({ rows: [INTERVIEW] as never, total: 1 });
  interviews.findById.mockResolvedValue(INTERVIEW as never);
  interviews.candidate.mockResolvedValue({ id: 1, status: 'in_progress' });
  interviews.create.mockResolvedValue(1);
  interviews.update.mockResolvedValue(undefined);
  interviews.updateFeedback.mockResolvedValue(undefined);
  interviews.isPanelist.mockResolvedValue(true);
  interviews.remove.mockResolvedValue(undefined);
});

describe('Interviews: who may do what', () => {
  it('a viewer lists interviews; without the key the answer is 403', async () => {
    expect((await (await allScope(VIEW)).get('/api/recruitment/interviews')).status).toBe(200);
    expect((await (await allScope('recruitment.candidate.view')).get('/api/recruitment/interviews')).status).toBe(403);
  });

  it('with "own" scope, a panelist is passed their own employee id', async () => {
    const res = await (await ownScope(VIEW)).get('/api/recruitment/interviews');
    expect(res.status).toBe(200);
    expect(interviews.list).toHaveBeenCalledWith({ scope: 'own', employeeId: 7 }, expect.objectContaining({ page: 1, per_page: 20 }));
  });

  it('only create/edit/delete can schedule, change or remove an interview', async () => {
    expect((await (await allScope(VIEW)).post('/api/recruitment/interviews').send({})).status).toBe(403);
    expect((await (await allScope(VIEW)).put('/api/recruitment/interviews/1').send({})).status).toBe(403);
    expect((await (await allScope(VIEW)).delete('/api/recruitment/interviews/1')).status).toBe(403);
  });
});

describe('Interviews: scheduling', () => {
  const BODY = { candidate_id: 1, scheduled_at: FUTURE, mode: 'video', location: 'https://meet', panelist_ids: [7] };

  it('schedules an interview with a panel of active employees', async () => {
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(201);
    expect(interviews.create).toHaveBeenCalledWith(expect.objectContaining({ candidate_id: 1, panelist_ids: [7] }), 5);
  });

  it('refuses a panelist who is not an active employee', async () => {
    recruitments.employeesExist.mockResolvedValue(new Set());
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(422);
    expect(res.body.errors.panelist_ids).toMatch(/no longer exists or is inactive/);
  });

  it('refuses a candidate whose hiring process is already finished', async () => {
    interviews.candidate.mockResolvedValue({ id: 1, status: 'hired' });
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already finished/);
  });

  it('refuses a candidate that no longer exists', async () => {
    interviews.candidate.mockResolvedValue(undefined);
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(422);
    expect(res.body.errors.candidate_id).toMatch(/no longer exists/);
  });

  it('refuses a scheduled time that has already passed', async () => {
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send({ ...BODY, scheduled_at: '2020-01-01T09:00' });
    expect(res.status).toBe(422);
    expect(res.body.errors.scheduled_at).toMatch(/already passed/);
  });
});

describe('Interviews: HR reschedules', () => {
  const BODY = { scheduled_at: FUTURE, mode: 'in_person', location: 'Office', panelist_ids: [7], status: 'scheduled' };

  it('reschedules or changes the panel, and the row says what the viewer may do', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(200);
    expect(interviews.update).toHaveBeenCalled();
    expect(res.body.can).toEqual({ edit: true, feedback: true, delete: false });
  });

  it('never writes a rating or feedback: HR only reads them', async () => {
    await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send({ ...BODY, rating: 5, feedback: 'sneaky' });
    expect(interviews.update.mock.calls[0]![1]).not.toHaveProperty('rating');
    expect(interviews.update.mock.calls[0]![1]).not.toHaveProperty('feedback');
  });

  it('HR cannot mark an interview completed (that happens when a panelist gives feedback)', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send({ ...BODY, status: 'completed' });
    expect(res.status).toBe(422);
    expect(interviews.update).not.toHaveBeenCalled();
  });

  it('a panelist with "own" scope cannot reschedule', async () => {
    const res = await (await ownScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(403);
    expect(interviews.update).not.toHaveBeenCalled();
  });

  it('refuses rescheduling an interview that was already cancelled', async () => {
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'cancelled' } as never);
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(409);
  });

  it('refuses rescheduling an interview that already took place', async () => {
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'completed' } as never);
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already taken place/);
  });

  it('an interview that no longer exists answers 404', async () => {
    interviews.findById.mockResolvedValue(undefined);
    expect((await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY)).status).toBe(404);
  });
});

describe('Interviews: only an interviewer gives feedback', () => {
  const FEEDBACK = { status: 'completed', rating: 4, feedback: 'Strong on fundamentals.' };
  const url = '/api/recruitment/interviews/1/feedback';

  it('a member of the panel saves their rating and feedback', async () => {
    const res = await (await ownScope(EDIT)).put(url).send(FEEDBACK);
    expect(res.status).toBe(200);
    expect(interviews.isPanelist).toHaveBeenCalledWith(1, 7);
    expect(interviews.updateFeedback).toHaveBeenCalledWith(1, FEEDBACK);
  });

  it('someone not on the panel is refused, even HR with "all" scope', async () => {
    interviews.isPanelist.mockResolvedValue(false);
    const res = await (await allScope(EDIT)).put(url).send(FEEDBACK);
    expect(res.status).toBe(403);
    expect(interviews.updateFeedback).not.toHaveBeenCalled();
  });

  it('requires a rating before marking it completed', async () => {
    const res = await (await ownScope(EDIT)).put(url).send({ ...FEEDBACK, rating: null });
    expect(res.status).toBe(422);
    expect(res.body.errors.rating).toMatch(/Rate the interview/);
  });

  it('refuses giving feedback on an interview that was cancelled', async () => {
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'cancelled' } as never);
    expect((await (await ownScope(EDIT)).put(url).send(FEEDBACK)).status).toBe(409);
  });

  it('a viewer without the edit key cannot give feedback', async () => {
    expect((await (await ownScope(VIEW)).put(url).send(FEEDBACK)).status).toBe(403);
  });
});

describe('Interviews: deleting', () => {
  it('deletes an interview', async () => {
    const res = await (await allScope(DELETE)).delete('/api/recruitment/interviews/1');
    expect(res.status).toBe(200);
    expect(interviews.remove).toHaveBeenCalledWith(1);
  });
});
