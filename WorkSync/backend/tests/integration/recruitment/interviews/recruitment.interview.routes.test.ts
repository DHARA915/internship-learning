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
  interviewRepository: { findClashes: vi.fn(), list: vi.fn(), findById: vi.fn(), candidate: vi.fn(), create: vi.fn(), update: vi.fn(), cancel: vi.fn(), saveFeedback: vi.fn(), isPanelist: vi.fn(), remove: vi.fn() },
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
const FUTURE_END = new Date(Date.now() + 86_400_000 + 3_600_000).toISOString().slice(0, 16);
const INTERVIEW = {
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: FUTURE, ends_at: FUTURE_END, mode: 'video', location: 'https://meet', status: 'scheduled', panelist_ids: [7, 8], panelist_names: 'Olivia Admin, Sam Lee', created_at: '',
  panelists: [{ employee_id: 7, employee_name: 'Olivia Admin' }, { employee_id: 8, employee_name: 'Sam Lee' }],
  feedbacks: [
    { employee_id: 7, employee_name: 'Olivia Admin', rating: 4, feedback: 'Strong on fundamentals.', updated_at: '' },
    { employee_id: 8, employee_name: 'Sam Lee', rating: 2, feedback: 'Weak on testing.', updated_at: '' },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  recruitments.employeesExist.mockResolvedValue(new Set([7, 8]));
  interviews.list.mockResolvedValue({ rows: [INTERVIEW] as never, total: 1 });
  interviews.findById.mockResolvedValue(INTERVIEW as never);
  interviews.candidate.mockResolvedValue({ id: 1, status: 'in_progress' });
  interviews.create.mockResolvedValue({ id: 1 });
  interviews.update.mockResolvedValue(null);
  interviews.findClashes.mockResolvedValue([]);
  interviews.saveFeedback.mockResolvedValue(undefined);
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
  const BODY = { candidate_id: 1, scheduled_at: FUTURE, ends_at: FUTURE_END, mode: 'video', location: 'https://meet', panelist_ids: [7] };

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
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send({ ...BODY, scheduled_at: '2020-01-01T09:00', ends_at: '2020-01-01T10:00' });
    expect(res.status).toBe(422);
    expect(res.body.errors.scheduled_at).toMatch(/already passed/);
  });

  it('needs an end that comes after the start, and at most 12 hours long', async () => {
    const before = await (await allScope(CREATE)).post('/api/recruitment/interviews').send({ ...BODY, ends_at: FUTURE });
    expect(before.status).toBe(422);
    expect(before.body.errors.ends_at).toMatch(/must end after it starts/);
    const tooLong = await (await allScope(CREATE)).post('/api/recruitment/interviews').send({ ...BODY, ends_at: new Date(Date.now() + 86_400_000 + 13 * 3_600_000).toISOString().slice(0, 16) });
    expect(tooLong.body.errors.ends_at).toMatch(/at most 12 hours/);
    const missing = await (await allScope(CREATE)).post('/api/recruitment/interviews').send({ ...BODY, ends_at: undefined });
    expect(missing.status).toBe(422);
    expect(interviews.create).not.toHaveBeenCalled();
  });

  const BUSY = { interview_id: 9, kind: 'panelist' as const, employee_id: 7, employee_name: 'Olivia Admin', candidate_name: 'Ravi Shah', scheduled_at: new Date(FUTURE), ends_at: new Date(FUTURE_END) };

  it('refuses a panel member who already has an interview at that time, naming who, with whom and when', async () => {
    interviews.create.mockResolvedValue({ clashes: [BUSY] });
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(422);
    expect(res.body.errors.panelist_ids).toMatch(/Olivia Admin already has an interview with Ravi Shah from .+ to .+ on /);
    expect(res.body.errors.panelist_ids).toMatch(/Choose another time or another panel member/);
  });

  it('refuses a candidate who already has an interview at that time', async () => {
    interviews.create.mockResolvedValue({ clashes: [{ ...BUSY, kind: 'candidate', employee_id: null, employee_name: null, candidate_name: 'Nina Patel' }] });
    const res = await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    expect(res.status).toBe(422);
    expect(res.body.errors.scheduled_time).toMatch(/Nina Patel already has an interview from/);
  });

  it('passes the chosen start and end to the repository, which checks the clash while it saves', async () => {
    await (await allScope(CREATE)).post('/api/recruitment/interviews').send(BODY);
    const saved = interviews.create.mock.calls[0]![0];
    expect(saved.scheduled_at).toEqual(new Date(FUTURE));
    expect(saved.ends_at).toEqual(new Date(FUTURE_END));
  });
});

describe('Interviews: availability of the panel', () => {
  const QUERY = `scheduled_at=${FUTURE}&ends_at=${FUTURE_END}&panelist_ids=7,8&candidate_id=1&exclude_id=3`;

  it('lists who is busy in the chosen time, leaving out the interview being rescheduled', async () => {
    interviews.findClashes.mockResolvedValue([{ interview_id: 9, kind: 'panelist', employee_id: 8, employee_name: 'Sam Lee', candidate_name: 'Ravi Shah', scheduled_at: new Date(FUTURE), ends_at: new Date(FUTURE_END) }]);
    const res = await (await allScope(CREATE)).get(`/api/recruitment/interviews/availability?${QUERY}`);
    expect(res.status).toBe(200);
    expect(res.body.busy).toEqual([expect.objectContaining({ kind: 'panelist', employee_id: 8, employee_name: 'Sam Lee', candidate_name: 'Ravi Shah' })]);
    expect(interviews.findClashes).toHaveBeenCalledWith(expect.objectContaining({ panelistIds: [7, 8], candidateId: 1, excludeId: 3 }));
  });

  it('answers nobody is busy for an end that is not after the start, and needs the create key', async () => {
    const res = await (await allScope(CREATE)).get(`/api/recruitment/interviews/availability?scheduled_at=${FUTURE}&ends_at=${FUTURE}&panelist_ids=7`);
    expect(res.body.busy).toEqual([]);
    expect((await (await allScope(VIEW)).get(`/api/recruitment/interviews/availability?${QUERY}`)).status).toBe(403);
  });
});

describe('Interviews: HR reschedules', () => {
  const BODY = { scheduled_at: FUTURE, ends_at: FUTURE_END, mode: 'in_person', location: 'Office', panelist_ids: [7, 8] };

  it('reschedules or changes the panel, and the row says what the viewer may do', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(200);
    expect(interviews.update).toHaveBeenCalled();
    expect(res.body.can).toEqual({ edit: true, cancel: true, feedback: true, delete: false, see_all_feedback: false });
  });

  it('never writes a rating or feedback: HR only reads them', async () => {
    await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send({ ...BODY, rating: 5, feedback: 'sneaky' });
    expect(interviews.update.mock.calls[0]![2]).not.toHaveProperty('rating');
    expect(interviews.update.mock.calls[0]![2]).not.toHaveProperty('feedback');
  });

  it('refuses a reschedule onto a time a panel member is busy, and checks nothing for a cancelled one', async () => {
    interviews.update.mockResolvedValue({ clashes: [{ interview_id: 9, kind: 'panelist', employee_id: 7, employee_name: 'Olivia Admin', candidate_name: 'Ravi Shah', scheduled_at: new Date(FUTURE), ends_at: new Date(FUTURE_END) }] });
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send(BODY);
    expect(res.status).toBe(422);
    expect(res.body.errors.panelist_ids).toMatch(/Olivia Admin already has an interview/);
    expect(interviews.update.mock.calls[0]![1]).toBe(1);
  });

  it('will not take a panel member off who has already given feedback', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send({ ...BODY, panelist_ids: [7] });
    expect(res.status).toBe(422);
    expect(res.body.errors.panelist_ids).toMatch(/Sam Lee already gave feedback on this interview, so can't be taken off the panel/);
    expect(interviews.update).not.toHaveBeenCalled();
  });

  it('a status sent with a reschedule is ignored: it stays Scheduled until the panel has given feedback, or HR cancels it', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/interviews/1').send({ ...BODY, status: 'completed' });
    expect(res.status).toBe(200);
    expect(interviews.update.mock.calls[0]![2]).not.toHaveProperty('status');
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
  const FEEDBACK = { rating: 4, feedback: 'Strong on fundamentals.' };
  const url = '/api/recruitment/interviews/1/feedback';

  it('a member of the panel saves their rating and feedback', async () => {
    const res = await (await ownScope(EDIT)).put(url).send(FEEDBACK);
    expect(res.status).toBe(200);
    expect(interviews.isPanelist).toHaveBeenCalledWith(1, 7);
    expect(interviews.saveFeedback).toHaveBeenCalledWith(1, 7, FEEDBACK);
  });

  it('someone not on the panel is refused, even HR with "all" scope', async () => {
    interviews.isPanelist.mockResolvedValue(false);
    const res = await (await allScope(EDIT)).put(url).send(FEEDBACK);
    expect(res.status).toBe(403);
    expect(interviews.saveFeedback).not.toHaveBeenCalled();
  });

  it('requires a rating', async () => {
    const res = await (await ownScope(EDIT)).put(url).send({ ...FEEDBACK, rating: null });
    expect(res.status).toBe(422);
    expect(res.body.errors.rating).toMatch(/Choose a rating/);
    expect(interviews.saveFeedback).not.toHaveBeenCalled();
  });

  it('cannot set the status or write for another member: the feedback is saved for the signed-in member only', async () => {
    await (await ownScope(EDIT)).put(url).send({ ...FEEDBACK, status: 'completed', employee_id: 8 });
    expect(interviews.saveFeedback).toHaveBeenCalledWith(1, 7, FEEDBACK);
  });

  it('refuses giving feedback on an interview that was cancelled', async () => {
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'cancelled' } as never);
    expect((await (await ownScope(EDIT)).put(url).send(FEEDBACK)).status).toBe(409);
  });

  it('a viewer without the edit key cannot give feedback', async () => {
    expect((await (await ownScope(VIEW)).put(url).send(FEEDBACK)).status).toBe(403);
  });
});

describe('Interviews: who reads the feedback', () => {
  it('HR with company-wide view reads every panel member\'s feedback', async () => {
    const res = await (await allScope(VIEW)).get('/api/recruitment/interviews/1');
    expect(res.body.feedbacks.map((entry: { employee_name: string }) => entry.employee_name)).toEqual(['Olivia Admin', 'Sam Lee']);
    expect(res.body.can.see_all_feedback).toBe(true);
    expect(res.body.feedback_count).toBe(2);
  });

  it('a panel member reads only their own, and sees how many gave feedback but not the others\' words', async () => {
    const res = await (await ownScope(VIEW)).get('/api/recruitment/interviews/1');
    expect(res.body.feedbacks).toEqual([expect.objectContaining({ employee_id: 7, rating: 4 })]);
    expect(res.body.my_feedback).toEqual({ rating: 4, feedback: 'Strong on fundamentals.' });
    expect(res.body.feedback_count).toBe(2);
    expect(res.body.can.see_all_feedback).toBe(false);
  });
});

describe('Interviews: HR cancels', () => {
  const CANCEL = '/api/recruitment/interviews/1/cancel';

  it('cancels a scheduled interview', async () => {
    interviews.cancel.mockResolvedValue(true);
    const res = await (await allScope(EDIT)).post(CANCEL);
    expect(res.status).toBe(200);
    expect(interviews.cancel).toHaveBeenCalledWith(1);
  });

  it('refuses one that is already cancelled or already completed, and says what to do', async () => {
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'cancelled' } as never);
    const cancelled = await (await allScope(EDIT)).post(CANCEL);
    expect(cancelled.status).toBe(409);
    expect(cancelled.body.message).toMatch(/already cancelled/);
    interviews.findById.mockResolvedValue({ ...INTERVIEW, status: 'completed' } as never);
    const completed = await (await allScope(EDIT)).post(CANCEL);
    expect(completed.status).toBe(409);
    expect(completed.body.message).toMatch(/already taken place/);
    expect(interviews.cancel).not.toHaveBeenCalled();
  });

  it('refuses when someone else changed it first (it is no longer scheduled)', async () => {
    interviews.cancel.mockResolvedValue(false);
    expect((await (await allScope(EDIT)).post(CANCEL)).status).toBe(409);
  });

  it('a panelist with "own" scope cannot cancel, and a viewer without edit cannot either', async () => {
    expect((await (await ownScope(EDIT)).post(CANCEL)).status).toBe(403);
    expect((await (await allScope(VIEW)).post(CANCEL)).status).toBe(403);
    expect(interviews.cancel).not.toHaveBeenCalled();
  });
});

describe('Interviews: deleting', () => {
  it('deletes an interview', async () => {
    const res = await (await allScope(DELETE)).delete('/api/recruitment/interviews/1');
    expect(res.status).toBe(200);
    expect(interviews.remove).toHaveBeenCalledWith(1);
  });
});
