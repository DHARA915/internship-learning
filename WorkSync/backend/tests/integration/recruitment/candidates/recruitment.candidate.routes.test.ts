import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { candidateRepository } from '../../../../src/repositories/recruitment/recruitment.candidate.repository.js';
import { recruitmentSourceRepository } from '../../../../src/repositories/recruitment/recruitment.config.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.candidate.repository.js', () => ({
  candidateRepository: {
    list: vi.fn(), filterOptions: vi.fn(), findById: vi.fn(), recruitment: vi.fn(), initialStage: vi.fn(), emailTaken: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn(), resumeOwner: vi.fn(), activeEmployeeExists: vi.fn(),
    listNotes: vi.fn(), addNote: vi.fn(), findNote: vi.fn(), removeNote: vi.fn(),
    listSkillZones: vi.fn(), skillZoneExists: vi.fn(), addSkillZone: vi.fn(), findSkillZoneEntry: vi.fn(), removeSkillZone: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.config.repository.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recruitmentSourceRepository: { findById: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const candidates = vi.mocked(candidateRepository);
const sources = vi.mocked(recruitmentSourceRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'recruitment.candidate.view';
const CREATE = 'recruitment.candidate.create';
const EDIT = 'recruitment.candidate.edit';
const DELETE = 'recruitment.candidate.delete';

async function signedIn(scope: 'all' | 'own', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const allScope = (...keys: string[]) => signedIn('all', ...keys);
const ownScope = (...keys: string[]) => signedIn('own', ...keys);

const CANDIDATE = {
  id: 1, recruitment_id: 9, recruitment_title: 'Backend Engineer - Round 1', open_job_title: 'Backend Engineer',
  stage_id: 2, stage_name: 'Applied', name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210',
  source_id: 1, source_name: 'LinkedIn', resume_url: '/uploads/candidate-resumes/abc.pdf', cover_note: 'Keen to join',
  gender: 'Female' as const, dob: '1995-05-20', portfolio_url: 'https://portfolio.example.com/nina', address: '12 Baker Street',
  city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560001', referred_by: null, referred_by_name: null,
  status: 'applied' as const, rejection_reason_id: null, rejection_reason_name: null, hired_at: null, created_at: '2027-01-16T09:00:00Z',
  applied_via: 'manual' as const, referral_name: null, created_by: 5,
};
const pdf = Buffer.from('%PDF-1.4\n%test\n');
const create = (agent: ReturnType<typeof request.agent>, data: Record<string, unknown>, withFile = true) => {
  const req = agent.post('/api/recruitment/candidates').field('data', JSON.stringify(data));
  return withFile ? req.attach('resume', pdf, { filename: 'resume.pdf', contentType: 'application/pdf' }) : req;
};
const update = (agent: ReturnType<typeof request.agent>, id: number, data: Record<string, unknown>) =>
  agent.put(`/api/recruitment/candidates/${id}`).field('data', JSON.stringify(data));

const REQUIRED_DETAILS = { gender: 'Female', dob: '1995-05-20', address: '12 Baker Street', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560001' };
const CREATE_FORM = { recruitment_id: 9, name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: 'Keen to join', ...REQUIRED_DETAILS };
const EDIT_FORM = { name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: 1, cover_note: 'Keen to join', status: 'applied', rejection_reason_id: null, ...REQUIRED_DETAILS };

beforeEach(() => {
  vi.clearAllMocks();
  candidates.list.mockResolvedValue({ rows: [CANDIDATE], total: 1 });
  candidates.findById.mockResolvedValue(CANDIDATE);
  candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: null });
  candidates.initialStage.mockResolvedValue({ id: 2 });
  candidates.emailTaken.mockResolvedValue(false);
  candidates.create.mockResolvedValue(1);
  candidates.usage.mockResolvedValue({ noteCount: 0, notes: [], skillZones: [] });
  candidates.resumeOwner.mockResolvedValue(1);
  candidates.activeEmployeeExists.mockResolvedValue(true);
  sources.findById.mockResolvedValue({ id: 1, name: 'LinkedIn', is_active: true, created_at: '' });
  candidates.listNotes.mockResolvedValue([]);
  candidates.addNote.mockResolvedValue(1);
  candidates.findNote.mockResolvedValue({ id: 1, candidate_id: 1 });
  candidates.listSkillZones.mockResolvedValue([]);
  candidates.skillZoneExists.mockResolvedValue(true);
  candidates.addSkillZone.mockResolvedValue(1);
  candidates.findSkillZoneEntry.mockResolvedValue({ id: 1, candidate_id: 1 });
});

describe('Candidates: filter choices', () => {
  const OPTIONS = { recruitments: [{ id: 9, title: 'Backend Engineer - Round 1' }], sources: [{ id: 1, name: 'LinkedIn' }] };

  it('a reporting manager with "own" scope gets the recruitments and sources of their own candidates, with no Configuration or Recruitments access', async () => {
    candidates.filterOptions.mockResolvedValue(OPTIONS);
    const res = await (await ownScope(VIEW)).get('/api/recruitment/candidates/filter-options');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(OPTIONS);
    expect(candidates.filterOptions).toHaveBeenCalledWith({ scope: 'own', employeeId: 7 });
  });

  it('needs the candidate view key', async () => {
    expect((await (await allScope('recruitment.pipeline.view')).get('/api/recruitment/candidates/filter-options')).status).toBe(403);
  });
});

describe('Candidates: the dropdown of active candidates (Schedule Interview)', () => {
  it('passes active=true on to the list so finished candidates are left out', async () => {
    await (await allScope(VIEW)).get('/api/recruitment/candidates?active=true');
    expect(candidates.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ active: 'true' }));
  });
});

describe('Candidates: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await allScope(VIEW)).get('/api/recruitment/candidates');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ name: 'Nina Patel' });
    expect((await (await allScope(VIEW)).get('/api/recruitment/candidates/1')).status).toBe(200);
    expect((await (await allScope('recruitment.pipeline.view')).get('/api/recruitment/candidates')).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await allScope(VIEW);
    expect((await create(agent, CREATE_FORM)).status).toBe(403);
    expect((await update(agent, 1, EDIT_FORM)).status).toBe(403);
    expect((await agent.delete('/api/recruitment/candidates/1')).status).toBe(403);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await create(await allScope(CREATE), CREATE_FORM)).status).toBe(201);
    expect((await update(await allScope(EDIT), 1, EDIT_FORM)).status).toBe(200);
    expect((await (await allScope(DELETE)).delete('/api/recruitment/candidates/1')).status).toBe(200);
  });

  it('a reporting manager with "own" scope is passed their own employee id as the list scope', async () => {
    const res = await (await ownScope(VIEW)).get('/api/recruitment/candidates');
    expect(res.status).toBe(200);
    expect(candidates.list).toHaveBeenCalledWith({ scope: 'own', employeeId: 7 }, expect.any(Object));
  });
});

describe('Candidates: create', () => {
  it('creates a candidate in the recruitment\'s initial stage and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(201);
    expect(candidates.create).toHaveBeenCalledWith(expect.objectContaining({ recruitment_id: 9, stage_id: 2, name: 'Nina Patel', email: 'nina@example.com' }), 5);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('refuses without a resume', async () => {
    const res = await create(await allScope(), CREATE_FORM, false);
    expect(res.status).toBe(422);
    expect(res.body.errors.resume).toMatch(/resume/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a phone number with letters or that is not exactly 10 digits', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, phone: 'n245hdwgdhwgeudhweiu' });
    expect(res.status).toBe(422);
    expect(res.body.errors.phone).toMatch(/10-digit/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('requires a phone number', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, phone: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.phone).toMatch(/phone number/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a date of birth in the future', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, dob: '2099-01-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.dob).toMatch(/cannot be in the future/);
  });

  it('refuses a date of birth under 18 years ago', async () => {
    const recentYear = new Date().getUTCFullYear() - 5;
    const res = await create(await allScope(), { ...CREATE_FORM, dob: `${recentYear}-01-01` });
    expect(res.status).toBe(422);
    expect(res.body.errors.dob).toMatch(/at least 18/);
  });

  it('accepts a candidate with no portfolio link or referrer (both optional)', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, portfolio_url: '', referred_by: '' });
    expect(res.status).toBe(201);
  });

  it('refuses a portfolio link that is not a valid URL', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, portfolio_url: 'not-a-url' });
    expect(res.status).toBe(422);
    expect(res.body.errors.portfolio_url).toMatch(/valid URL/);
  });

  it('requires a gender', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, gender: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.gender).toMatch(/gender/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('requires a date of birth', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, dob: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.dob).toMatch(/date of birth/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('requires an address, city, state, country and zip code', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, address: '', city: '', state: '', country: '', zip: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.address).toMatch(/address/);
    expect(res.body.errors.city).toMatch(/city/);
    expect(res.body.errors.state).toMatch(/state/);
    expect(res.body.errors.country).toMatch(/country/);
    expect(res.body.errors.zip).toMatch(/zip code/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a "Referred By" who is not an active employee', async () => {
    candidates.activeEmployeeExists.mockResolvedValue(false);
    const res = await create(await allScope(), { ...CREATE_FORM, referred_by: 99 });
    expect(res.status).toBe(422);
    expect(res.body.errors.referred_by).toMatch(/active employee/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('requires a source', async () => {
    const res = await create(await allScope(), { ...CREATE_FORM, source_id: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.source_id).toMatch(/Choose a source/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a source that no longer exists', async () => {
    sources.findById.mockResolvedValue(undefined);
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.source_id).toMatch(/no longer exists/);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a recruitment that is not open', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'closed', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/recruitment that is open/);
  });

  it('refuses a recruitment whose job is not published', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: false, start_date: null, open_job_closing_date: null });
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/not published/);
  });

  it('refuses a recruitment whose application window has not opened yet', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: '2099-01-01', open_job_closing_date: null });
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/don't open until/);
  });

  it('refuses a recruitment whose application window has closed', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: '2000-01-01' });
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/closed on/);
  });

  it('refuses a recruitment with no "Initial" stage', async () => {
    candidates.initialStage.mockResolvedValue(undefined);
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/no "Initial" stage/);
  });

  it('refuses an email already used in this recruitment', async () => {
    candidates.emailTaken.mockResolvedValue(true);
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.email).toMatch(/already applied/);
  });

  it('refuses a recruitment that no longer exists', async () => {
    candidates.recruitment.mockResolvedValue(undefined);
    const res = await create(await allScope(), CREATE_FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.recruitment_id).toMatch(/no longer exists/);
  });
});

describe('Candidates: whose details may be edited', () => {
  const PUBLIC = { ...CANDIDATE, applied_via: 'public' as const, created_by: null, source_name: 'Company Careers Page' };

  it('the list says per row whether the viewer may edit it: only a candidate they added by hand', async () => {
    candidates.list.mockResolvedValue({ rows: [CANDIDATE, PUBLIC, { ...CANDIDATE, id: 3, created_by: 99 }], total: 3 });
    const res = await (await allScope(VIEW, EDIT)).get('/api/recruitment/candidates');
    expect(res.body.data.map((row: { can: { edit: boolean } }) => row.can.edit)).toEqual([true, false, false]);
    const viewOnly = await (await allScope(VIEW)).get('/api/recruitment/candidates');
    expect(viewOnly.body.data.every((row: { can: { edit: boolean } }) => row.can.edit === false)).toBe(true);
  });

  it('refuses to edit a careers-page application, saying the details are the applicant\'s own', async () => {
    candidates.findById.mockResolvedValue(PUBLIC);
    const res = await update(await allScope(EDIT), 1, EDIT_FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/applied through the careers page, so their details are their own/);
    expect(candidates.update).not.toHaveBeenCalled();
  });

  it('refuses to edit a candidate another HR account added, but the Super Admin may', async () => {
    candidates.findById.mockResolvedValue({ ...CANDIDATE, created_by: 99 });
    const refused = await update(await allScope(EDIT), 1, EDIT_FORM);
    expect(refused.status).toBe(403);
    expect(refused.body.message).toMatch(/added by another HR account/);
    expect((await update(await allScope(), 1, EDIT_FORM)).status).toBe(200);
  });

  it('a careers-page candidate can still get notes and skill-zone entries from HR', async () => {
    candidates.findById.mockResolvedValue(PUBLIC);
    candidates.addNote.mockResolvedValue(1);
    candidates.listNotes.mockResolvedValue([]);
    const res = await (await allScope(EDIT)).post('/api/recruitment/candidates/1/notes').send({ description: 'Strong CV' });
    expect(res.status).toBe(201);
  });

  it('lists candidates by how they applied', async () => {
    await (await allScope(VIEW)).get('/api/recruitment/candidates?applied_via=public');
    expect(candidates.list).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ applied_via: 'public' }));
  });

  it('a manual candidate is filed as "manual" by whoever added them', async () => {
    await create(await allScope(CREATE), CREATE_FORM);
    expect(candidates.create).toHaveBeenCalledWith(expect.objectContaining({ applied_via: 'manual', referral_name: null }), 5);
  });

  it('refuses a zip code with letters or symbols, and one that is too short or long', async () => {
    for (const zip of ['56A001', '560 001', '12', '12345678901']) {
      const res = await create(await allScope(CREATE), { ...CREATE_FORM, zip });
      expect(res.status).toBe(422);
      expect(res.body.errors.zip).toBe('Enter the zip code using digits only (4 to 10 digits)');
    }
    expect(candidates.create).not.toHaveBeenCalled();
  });
});

describe('Candidates: edit', () => {
  it('a rejected status needs a reason', async () => {
    const res = await update(await allScope(), 1, { ...EDIT_FORM, status: 'rejected', rejection_reason_id: null });
    expect(res.status).toBe(422);
    expect(res.body.errors.rejection_reason_id).toMatch(/why the candidate was rejected/);
  });

  it('a reason only applies when rejected', async () => {
    const res = await update(await allScope(), 1, { ...EDIT_FORM, status: 'applied', rejection_reason_id: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.rejection_reason_id).toMatch(/only applies/);
  });

  it('accepts a rejected status with a reason', async () => {
    const res = await update(await allScope(), 1, { ...EDIT_FORM, status: 'rejected', rejection_reason_id: 2 });
    expect(res.status).toBe(200);
    expect(candidates.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'rejected', rejection_reason_id: 2 }), null);
  });

  it('sets hired_at the first time a candidate is marked hired', async () => {
    const res = await update(await allScope(), 1, { ...EDIT_FORM, status: 'hired' });
    expect(res.status).toBe(200);
    expect(candidates.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'hired', hired_at: expect.any(Date) }), null);
  });

  it('does not re-set hired_at once already hired', async () => {
    candidates.findById.mockResolvedValue({ ...CANDIDATE, status: 'hired' });
    const res = await update(await allScope(), 1, { ...EDIT_FORM, status: 'hired' });
    expect(res.status).toBe(200);
    expect(candidates.update).toHaveBeenCalledWith(1, expect.not.objectContaining({ hired_at: expect.any(Date) }), null);
  });

  it('a candidate that no longer exists answers 404', async () => {
    candidates.findById.mockResolvedValue(undefined);
    expect((await (await allScope()).get('/api/recruitment/candidates/9')).status).toBe(404);
    expect((await update(await allScope(), 9, EDIT_FORM)).status).toBe(404);
    expect((await (await allScope()).delete('/api/recruitment/candidates/9')).status).toBe(404);
  });

  it('reports what deleting a candidate would affect, for the delete-confirmation dialog', async () => {
    candidates.usage.mockResolvedValue({ noteCount: 1, notes: [{ description: 'Strong portfolio' }], skillZones: [{ name: 'Frontend Talent' }] });
    const res = await (await allScope(DELETE)).get('/api/recruitment/candidates/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      record_label: 'Nina Patel',
      blocked: [],
      related: [
        { key: 'notes', label: 'Notes', count: 1, items: [{ label: 'Strong portfolio' }] },
        { key: 'skill_zones', label: 'Skill Zones', count: 1, items: [{ label: 'Frontend Talent' }] },
      ],
    });
  });

  it('refuses the usage check without the delete key, and 404s for a candidate that no longer exists', async () => {
    expect((await (await allScope(VIEW)).get('/api/recruitment/candidates/1/usage')).status).toBe(403);
    candidates.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).get('/api/recruitment/candidates/9/usage')).status).toBe(404);
  });
});

describe('Candidates: notes', () => {
  it('adds and removes a note behind the edit key', async () => {
    const viewer = await allScope(VIEW);
    expect((await viewer.post('/api/recruitment/candidates/1/notes').send({ description: 'Strong interview' })).status).toBe(403);

    const editor = await allScope(VIEW, EDIT);
    expect((await editor.get('/api/recruitment/candidates/1/notes')).status).toBe(200);
    const added = await editor.post('/api/recruitment/candidates/1/notes').send({ description: 'Strong interview' });
    expect(added.status).toBe(201);
    expect(candidates.addNote).toHaveBeenCalledWith(1, 'Strong interview', 5);

    expect((await editor.delete('/api/recruitment/candidates/notes/1')).status).toBe(200);
  });

  it('requires a non-empty note', async () => {
    const res = await (await allScope(EDIT)).post('/api/recruitment/candidates/1/notes').send({ description: '  ' });
    expect(res.status).toBe(422);
    expect(candidates.addNote).not.toHaveBeenCalled();
  });
});

describe('Candidates: skill zones', () => {
  it('adds and removes a skill zone entry behind the edit key', async () => {
    const editor = await allScope(VIEW, EDIT);
    expect((await editor.get('/api/recruitment/candidates/1/skill-zones')).status).toBe(200);
    const added = await editor.post('/api/recruitment/candidates/1/skill-zones').send({ skill_zone_id: 3, reason: 'Strong frontend skills' });
    expect(added.status).toBe(201);
    expect(candidates.addSkillZone).toHaveBeenCalledWith(1, 3, 'Strong frontend skills', 5);
    expect((await editor.delete('/api/recruitment/candidates/skill-zones/1')).status).toBe(200);
  });

  it('refuses a skill zone that no longer exists', async () => {
    candidates.skillZoneExists.mockResolvedValue(false);
    const res = await (await allScope(EDIT)).post('/api/recruitment/candidates/1/skill-zones').send({ skill_zone_id: 99 });
    expect(res.status).toBe(422);
    expect(res.body.errors.skill_zone_id).toMatch(/no longer exists/);
  });
});
