import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { recruitmentSourceRepository, rejectionReasonRepository, skillZoneRepository, stageTemplateRepository } from '../../../../src/repositories/recruitment/recruitment.config.repository.js';
import type { StageTemplate } from '../../../../src/types/recruitment/recruitment.types.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.config.repository.js', () => {
  const lookup = () => ({ list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn() });
  return {
    recruitmentSourceRepository: lookup(), rejectionReasonRepository: lookup(), skillZoneRepository: lookup(),
    stageTemplateRepository: { list: vi.fn(), findById: vi.fn(), findBySequence: vi.fn(), nextSequence: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn(), reorder: vi.fn() },
  };
});

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };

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

const ROW = { id: 1, name: 'LinkedIn', is_active: true, created_at: '2027-01-05T09:00:00Z' };

/** The three lists made of unique names share every rule; only the URL, wording and permission feature differ. */
const NAME_LISTS = [
  { label: 'sources', url: '/api/recruitment/sources', feature: 'recruitment_config', repo: vi.mocked(recruitmentSourceRepository), noun: 'Source' },
  { label: 'rejection reasons', url: '/api/recruitment/rejection-reasons', feature: 'recruitment_config', repo: vi.mocked(rejectionReasonRepository), noun: 'Rejection reason' },
  { label: 'skill zones', url: '/api/recruitment/skill-zones', feature: 'skill_zone', repo: vi.mocked(skillZoneRepository), noun: 'Skill zone' },
];

beforeEach(() => {
  vi.clearAllMocks();
  for (const list of NAME_LISTS) {
    list.repo.list.mockResolvedValue([ROW]);
    list.repo.findById.mockResolvedValue(ROW);
    list.repo.nameTaken.mockResolvedValue(false);
    list.repo.create.mockResolvedValue(1);
    list.repo.usage.mockResolvedValue([]);
  }
});

describe.each(NAME_LISTS)('Recruitment $label: who may do what', ({ url, feature, repo }) => {
  const key = (action: string) => `recruitment.${feature}.${action}`;

  it('the view key reads the list; another feature\'s key gets 403', async () => {
    expect((await (await signedIn(key('view'))).get(url)).body.data).toEqual([ROW]);
    expect((await (await signedIn()).get(url)).status).toBe(200);
    expect((await (await signedIn('recruitment.candidate.view')).get(url)).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await signedIn(key('view'));
    expect((await agent.post(url).send({ name: 'X' })).status).toBe(403);
    expect((await agent.put(`${url}/1`).send({ name: 'X' })).status).toBe(403);
    expect((await agent.delete(`${url}/1`)).status).toBe(403);
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(key('create'))).post(url).send({ name: 'X' })).status).toBe(201);
    expect((await (await signedIn(key('edit'))).put(`${url}/1`).send({ name: 'X' })).status).toBe(200);
    expect((await (await signedIn(key('delete'))).delete(`${url}/1`)).status).toBe(200);
  });
});

describe.each(NAME_LISTS)('Recruitment $label: rules', ({ url, repo, noun }) => {
  it('creates with a trimmed name, active by default, and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn()).post(url).send({ name: '  Job Fair  ' });
    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Job Fair', is_active: true }), 5);
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('refuses an empty name and a name that is too long, under the name field', async () => {
    const agent = await signedIn();
    const empty = await agent.post(url).send({ name: '   ' });
    expect(empty.status).toBe(422);
    expect(empty.body.errors.name).toMatch(/Enter the .* name/);
    expect((await agent.post(url).send({ name: 'x'.repeat(151) })).body.errors.name).toMatch(/at most/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a name that exists (capitals ignored) and says what to do', async () => {
    repo.nameTaken.mockResolvedValue(true);
    const res = await (await signedIn()).post(url).send({ name: 'linkedin' });
    expect(res.status).toBe(422);
    expect(res.body.errors.name).toBe(`${noun} "linkedin" already exists. Use another name, or edit the existing ${noun.toLowerCase()}.`);
  });

  it('editing a row checks the name against the other rows only', async () => {
    await (await signedIn()).put(`${url}/1`).send({ name: 'LinkedIn', is_active: false });
    expect(repo.nameTaken).toHaveBeenCalledWith('LinkedIn', 1);
    expect(repo.update).toHaveBeenCalledWith(1, expect.objectContaining({ is_active: false }));
  });

  it('answers 404 for a row that is gone', async () => {
    repo.findById.mockResolvedValue(undefined);
    expect((await (await signedIn()).put(`${url}/9`).send({ name: 'X' })).status).toBe(404);
    expect((await (await signedIn()).delete(`${url}/9`)).status).toBe(404);
  });

  it('refuses to delete a row that is in use (409 with what uses it) and deletes a free one', async () => {
    repo.usage.mockResolvedValue([{ count: 3, label: 'candidates' }, { count: 1, label: 'recruitment' }]);
    const agent = await signedIn();
    const refused = await agent.delete(`${url}/1`);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain('is already in use (3 candidates and 1 recruitment)');
    expect(repo.remove).not.toHaveBeenCalled();
    repo.usage.mockResolvedValue([]);
    expect((await agent.delete(`${url}/1`)).status).toBe(200);
    expect(repo.remove).toHaveBeenCalledWith(1);
  });
});

describe('Recruitment skill zones keep a description', () => {
  it('saves it trimmed, and an empty one as null', async () => {
    const agent = await signedIn();
    await agent.post('/api/recruitment/skill-zones').send({ name: 'Designers', description: '  UI and UX  ' });
    expect(skillZoneRepository.create).toHaveBeenCalledWith({ name: 'Designers', description: 'UI and UX', is_active: true }, 5);
    await agent.post('/api/recruitment/skill-zones').send({ name: 'Writers', description: '   ' });
    expect(skillZoneRepository.create).toHaveBeenLastCalledWith({ name: 'Writers', description: null, is_active: true }, 5);
  });
});

describe('Recruitment stage templates', () => {
  const URL = '/api/recruitment/stage-templates';
  const stages = vi.mocked(stageTemplateRepository);
  const SCREENING: StageTemplate = { id: 2, name: 'Screening', stage_type: 'test', sequence: 2, created_at: '2027-01-05T09:00:00Z' };

  beforeEach(() => {
    stages.list.mockResolvedValue([SCREENING]);
    stages.findById.mockResolvedValue(SCREENING);
    stages.findBySequence.mockResolvedValue(undefined);
    stages.nextSequence.mockResolvedValue(6);
    stages.create.mockResolvedValue(2);
    stages.usage.mockResolvedValue([]);
  });

  it('is guarded by the configuration keys', async () => {
    expect((await (await signedIn('recruitment.recruitment_config.view')).get(URL)).body.data).toEqual([SCREENING]);
    expect((await (await signedIn('recruitment.skill_zone.view')).get(URL)).status).toBe(403);
    expect((await (await signedIn('recruitment.recruitment_config.view')).post(URL).send({ name: 'Final', stage_type: 'offer' })).status).toBe(403);
  });

  it('puts a stage without an order last', async () => {
    const res = await (await signedIn()).post(URL).send({ name: 'Final Round', stage_type: 'interview', sequence: '' });
    expect(res.status).toBe(201);
    expect(stages.create).toHaveBeenCalledWith({ name: 'Final Round', stage_type: 'interview', sequence: 6 }, 5);
  });

  it('keeps the chosen order and refuses one another stage holds, naming it', async () => {
    const agent = await signedIn();
    await agent.post(URL).send({ name: 'Task', stage_type: 'test', sequence: 3 });
    expect(stages.create).toHaveBeenCalledWith({ name: 'Task', stage_type: 'test', sequence: 3 }, 5);
    stages.findBySequence.mockResolvedValue(SCREENING);
    const clash = await agent.post(URL).send({ name: 'Task', stage_type: 'test', sequence: 2 });
    expect(clash.status).toBe(422);
    expect(clash.body.errors.sequence).toContain('Order 2 is already used by "Screening"');
  });

  it('refuses an unknown type and an order below 1', async () => {
    const agent = await signedIn();
    expect((await agent.post(URL).send({ name: 'X', stage_type: 'weird' })).body.errors.stage_type).toBe('Choose the stage type');
    expect((await agent.post(URL).send({ name: 'X', stage_type: 'test', sequence: 0 })).body.errors.sequence).toBe('The order starts at 1');
  });

  it('an edit that leaves the order empty keeps the stage where it is', async () => {
    await (await signedIn()).put(`${URL}/2`).send({ name: 'Phone Screening', stage_type: 'test' });
    expect(stages.update).toHaveBeenCalledWith(2, { name: 'Phone Screening', stage_type: 'test', sequence: 2 });
    expect(stages.findBySequence).toHaveBeenCalledWith(2, 2);
  });

  it('refuses to delete a stage that is in use, and deletes a free one', async () => {
    stages.usage.mockResolvedValue([{ count: 2, label: 'recruitments' }]);
    const agent = await signedIn();
    const refused = await agent.delete(`${URL}/2`);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain('Stage "Screening" is already in use (2 recruitments)');
    stages.usage.mockResolvedValue([]);
    expect((await agent.delete(`${URL}/2`)).status).toBe(200);
  });

  it('reorders the stage templates when the dragged set matches the current ones', async () => {
    const OTHER: StageTemplate = { id: 3, name: 'Final', stage_type: 'offer', sequence: 1, created_at: '2027-01-05T09:00:00Z' };
    stages.list.mockResolvedValue([OTHER, SCREENING]);
    const res = await (await signedIn()).put(`${URL}/reorder`).send({ stage_ids: [2, 3] });
    expect(res.status).toBe(200);
    expect(stages.reorder).toHaveBeenCalledWith([2, 3]);
  });

  it('refuses reorder (and is guarded) when the set of ids does not match the current stages', async () => {
    stages.list.mockResolvedValue([SCREENING]);
    expect((await (await signedIn('recruitment.recruitment_config.view')).put(`${URL}/reorder`).send({ stage_ids: [2] })).status).toBe(403);
    const res = await (await signedIn()).put(`${URL}/reorder`).send({ stage_ids: [2, 99] });
    expect(res.status).toBe(409);
    expect(stages.reorder).not.toHaveBeenCalled();
  });
});
