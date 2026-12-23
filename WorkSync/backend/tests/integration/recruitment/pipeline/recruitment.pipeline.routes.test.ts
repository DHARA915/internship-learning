import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { recruitmentRepository } from '../../../../src/repositories/recruitment/recruitment.recruitment.repository.js';
import { candidateRepository } from '../../../../src/repositories/recruitment/recruitment.candidate.repository.js';
import { rejectionReasonRepository } from '../../../../src/repositories/recruitment/recruitment.config.repository.js';
import { pipelineRepository } from '../../../../src/repositories/recruitment/recruitment.pipeline.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.recruitment.repository.js', () => ({
  recruitmentRepository: { findById: vi.fn(), listStages: vi.fn(), findStageById: vi.fn() },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.candidate.repository.js', () => ({
  candidateRepository: { forBoard: vi.fn(), findById: vi.fn() },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.config.repository.js', () => ({
  recruitmentSourceRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), usage: vi.fn(), remove: vi.fn() },
  rejectionReasonRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), usage: vi.fn(), remove: vi.fn() },
  skillZoneRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), usage: vi.fn(), remove: vi.fn() },
  stageTemplateRepository: { list: vi.fn(), findById: vi.fn(), findBySequence: vi.fn(), nextSequence: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.pipeline.repository.js', () => ({
  pipelineRepository: { recruitmentsForViewer: vi.fn(), candidateForMove: vi.fn(), moveCandidate: vi.fn(), withdrawCandidate: vi.fn(), rejectCandidate: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const recruitments = vi.mocked(recruitmentRepository);
const candidates = vi.mocked(candidateRepository);
const rejectionReasons = vi.mocked(rejectionReasonRepository);
const pipeline = vi.mocked(pipelineRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'recruitment.pipeline.view';
const EDIT = 'recruitment.pipeline.edit';
const APPROVE = 'recruitment.pipeline.approve';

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

const RECRUITMENT = { id: 9, open_job_id: 1, open_job_title: 'Backend Engineer', title: 'Backend Engineer', status: 'open', manager_ids: [] as number[] };
const STAGE_APPLIED = { id: 1, recruitment_id: 9, name: 'Applied', stage_type: 'initial' as const, sequence: 1, manager_ids: [7], created_at: '' };
const STAGE_SCREEN = { id: 2, recruitment_id: 9, name: 'Screening', stage_type: 'test' as const, sequence: 2, manager_ids: [7], created_at: '' };
const STAGE_HIRED = { id: 3, recruitment_id: 9, name: 'Hired', stage_type: 'hired' as const, sequence: 3, manager_ids: [], created_at: '' };
const STAGE_CANCELLED = { id: 4, recruitment_id: 9, name: 'Cancelled', stage_type: 'cancelled' as const, sequence: 4, manager_ids: [], created_at: '' };
const CANDIDATE = { id: 1, recruitment_id: 9, stage_id: 1, status: 'applied' };
const FULL_CANDIDATE = { id: 1, name: 'Nina Patel', stage_id: 2, status: 'in_progress' };

const stageById = (id: number) => [STAGE_APPLIED, STAGE_SCREEN, STAGE_HIRED, STAGE_CANCELLED].find((stage) => stage.id === id);

beforeEach(() => {
  vi.clearAllMocks();
  recruitments.findById.mockResolvedValue(RECRUITMENT as never);
  recruitments.listStages.mockResolvedValue([STAGE_APPLIED, STAGE_SCREEN, STAGE_HIRED, STAGE_CANCELLED] as never);
  recruitments.findStageById.mockImplementation((id: number) => Promise.resolve(stageById(id) as never));
  candidates.forBoard.mockResolvedValue([] as never);
  candidates.findById.mockResolvedValue(FULL_CANDIDATE as never);
  pipeline.recruitmentsForViewer.mockResolvedValue([{ id: 9, title: 'Backend Engineer', open_job_title: 'Backend Engineer' }] as never);
  pipeline.candidateForMove.mockResolvedValue(CANDIDATE as never);
  pipeline.moveCandidate.mockResolvedValue({ moved: true });
  pipeline.withdrawCandidate.mockResolvedValue({ withdrawn: true });
  pipeline.rejectCandidate.mockResolvedValue({ rejected: true });
  rejectionReasons.findById.mockResolvedValue({ id: 1, name: 'Not a fit' } as never);
});

describe('Pipeline: who may do what', () => {
  it('a viewer reads the board; without the key the answer is 403', async () => {
    const res = await (await allScope(VIEW)).get('/api/recruitment/pipeline/9');
    expect(res.status).toBe(200);
    expect((await (await allScope('recruitment.candidate.view')).get('/api/recruitment/pipeline/9')).status).toBe(403);
  });

  it('a viewer cannot move a candidate', async () => {
    const res = await (await allScope(VIEW)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(res.status).toBe(403);
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();
  });

  it('with "all" scope, an "own" stage manager is passed their own employee id', async () => {
    const res = await (await ownScope(VIEW)).get('/api/recruitment/pipeline/9');
    expect(res.status).toBe(200);
    expect(res.body.stages.map((stage: { id: number }) => stage.id)).toEqual([1, 2]);
    expect(res.body.all_stages.map((stage: { id: number }) => stage.id)).toEqual([1, 2, 3, 4]);
    expect(candidates.forBoard).toHaveBeenCalledWith({ scope: 'own', employeeId: 7 }, 9);
  });

  it('a recruitment manager works every stage of their recruitment, not only the ones they manage', async () => {
    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, manager_ids: [7] } as never);
    recruitments.listStages.mockResolvedValue([{ ...STAGE_APPLIED, manager_ids: [] }, { ...STAGE_SCREEN, manager_ids: [] }, STAGE_HIRED, STAGE_CANCELLED] as never);
    const res = await (await ownScope(VIEW)).get('/api/recruitment/pipeline/9');
    expect(res.body.stages).toHaveLength(4);
  });
});

describe('Pipeline: rejection reasons for the reject window', () => {
  it('anyone who may move candidates reads the active reasons, with no Configuration access (a stage manager)', async () => {
    rejectionReasons.list.mockResolvedValue([{ id: 1, name: 'Not a fit', is_active: true, created_at: '' }] as never);
    const res = await (await ownScope(EDIT)).get('/api/recruitment/pipeline/rejection-reasons');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1, name: 'Not a fit', is_active: true, created_at: '' }]);
    expect(rejectionReasons.list).toHaveBeenCalledWith({ active: 'true', order: 'asc' });
  });

  it('is refused without the pipeline edit key (a viewer cannot reject)', async () => {
    expect((await (await allScope(VIEW)).get('/api/recruitment/pipeline/rejection-reasons')).status).toBe(403);
  });
});

describe('Pipeline: recruitments picker', () => {
  it('lists the open recruitments the viewer has a board for, scoped for "own"', async () => {
    const res = await (await ownScope(VIEW)).get('/api/recruitment/pipeline');
    expect(res.status).toBe(200);
    expect(pipeline.recruitmentsForViewer).toHaveBeenCalledWith({ scope: 'own', employeeId: 7 });
  });

  it('without the key the answer is 403', async () => {
    expect((await (await allScope('recruitment.candidate.view')).get('/api/recruitment/pipeline')).status).toBe(403);
  });
});

describe('Pipeline: board', () => {
  it('"all" scope sees every stage', async () => {
    const res = await (await allScope(VIEW)).get('/api/recruitment/pipeline/9');
    expect(res.body.stages).toHaveLength(4);
  });

  it('a recruitment that no longer exists answers 404', async () => {
    recruitments.findById.mockResolvedValue(undefined);
    expect((await (await allScope(VIEW)).get('/api/recruitment/pipeline/9')).status).toBe(404);
  });
});

describe('Pipeline: two people moving the same candidate', () => {
  it('refuses a move made from a stale board (the candidate is no longer in the stage the person saw)', async () => {
    const res = await (await allScope(VIEW, EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2, from_stage_id: 3 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already moved to "Applied" by someone else/);
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();
  });

  it('refuses when another person wins the race after validation (the locked row no longer matches)', async () => {
    pipeline.moveCandidate.mockResolvedValue({ moved: false, stage_id: 2 });
    const res = await (await allScope(VIEW, EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2, from_stage_id: 1 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already moved to "Screening"/);
  });

  it('hands the stage and status it validated against to the locked update', async () => {
    await (await allScope(VIEW, EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2, from_stage_id: 1 });
    expect(pipeline.moveCandidate).toHaveBeenCalledWith(1, 2, expect.any(Number), { stage_id: 1, status: 'applied' }, expect.objectContaining({ status: 'in_progress' }));
  });
});

describe('Pipeline: moving a candidate', () => {
  it('moves a candidate to an ordinary stage and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(res.status).toBe(200);
    expect(pipeline.moveCandidate).toHaveBeenCalledWith(1, 2, 5, { stage_id: 1, status: 'applied' }, { status: 'in_progress' });
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('refuses a stage from another recruitment', async () => {
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve(id === 2 ? { ...STAGE_SCREEN, recruitment_id: 99 } as never : stageById(id) as never));
    const res = await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.stage_id).toMatch(/own recruitment/);
  });

  it('refuses moving to the same stage', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 1 });
    expect(res.status).toBe(409);
  });

  it('refuses moving a candidate whose hiring process is already finished', async () => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 3, status: 'hired' } as never);
    const res = await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already finished/);
  });

  it.each(['rejected', 'withdrawn'])('refuses moving a candidate already %s in an ordinary stage (a board left open from before)', async (status) => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, status } as never);
    const res = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2, from_stage_id: 1 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(new RegExp(`already ${status}`));
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();
  });

  it('moving into "Hired" needs the approve key, not just edit', async () => {
    const res = await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 });
    expect(res.status).toBe(403);
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();
  });

  it('moving into "Hired" with approve sets the candidate hired', async () => {
    const res = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 });
    expect(res.status).toBe(200);
    expect(pipeline.moveCandidate).toHaveBeenCalledWith(1, 3, 5, { stage_id: 1, status: 'applied' }, expect.objectContaining({ status: 'hired', hired_at: expect.any(Date) }));
  });

  it('moving into "Cancelled" needs a rejection reason', async () => {
    const res = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4 });
    expect(res.status).toBe(422);
    expect(res.body.errors.rejection_reason_id).toMatch(/Choose why/);
  });

  it('moving into "Cancelled" with a reason rejects the candidate', async () => {
    const res = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4, rejection_reason_id: 1 });
    expect(res.status).toBe(200);
    expect(pipeline.moveCandidate).toHaveBeenCalledWith(1, 4, 5, { stage_id: 1, status: 'applied' }, { status: 'rejected', rejection_reason_id: 1 });
  });

  it('refuses a rejection reason that no longer exists', async () => {
    rejectionReasons.findById.mockResolvedValue(undefined);
    const res = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4, rejection_reason_id: 1 });
    expect(res.status).toBe(422);
    expect(res.body.errors.rejection_reason_id).toMatch(/no longer exists/);
  });

  it('an "own" stage manager can only move within the stages they manage', async () => {
    const outside = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 });
    expect(outside.status).toBe(403);

    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 1 } as never);
    const inside = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(inside.status).toBe(200);
  });

  it('an "own" stage manager hands a candidate on to the next stage even when someone else manages it, and may reject without the approve key', async () => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 1 } as never);
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve((id === 2 ? { ...STAGE_SCREEN, manager_ids: [] } : stageById(id)) as never));
    const forward = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 });
    expect(forward.status).toBe(200);
    const reject = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4, rejection_reason_id: 1 });
    expect(reject.status).toBe(200);
    expect(pipeline.moveCandidate).toHaveBeenLastCalledWith(1, 4, 5, { stage_id: 1, status: 'applied' }, { status: 'rejected', rejection_reason_id: 1 });
  });

  it('an "own" person who does not manage the candidate\'s current stage cannot move or reject them', async () => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 3 } as never);
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve((id === 3 ? { ...STAGE_HIRED, stage_type: 'test', manager_ids: [99] } : stageById(id)) as never));
    const res = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4, rejection_reason_id: 1 });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/don't manage this candidate's stage/);
  });

  it('an "own" person moves a candidate one stage at a time: skipping a stage is refused, going back is refused, HR (all scope) may do either', async () => {
    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, manager_ids: [7] } as never);
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve({ ...stageById(id), manager_ids: [] } as never));
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 1 } as never);
    const skip = await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 });
    expect(skip.status).toBe(403);
    expect(skip.body.message).toMatch(/only one stage at a time, to "Screening"/);
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();

    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 2 } as never);
    expect((await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 1 })).status).toBe(403);

    const hr = await (await allScope(EDIT, APPROVE)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 });
    expect(hr.status).toBe(200);
  });

  it('a recruitment manager moves a candidate to the next stage, hiring included, and rejects from anywhere', async () => {
    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, manager_ids: [7] } as never);
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve({ ...stageById(id), manager_ids: [] } as never));
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 2 } as never);
    expect((await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 3 })).status).toBe(200);
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: 1 } as never);
    expect((await (await ownScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 4, rejection_reason_id: 1 })).status).toBe(200);
  });

  it('a candidate that no longer exists answers 404', async () => {
    pipeline.candidateForMove.mockResolvedValue(undefined);
    expect((await (await allScope(EDIT)).put('/api/recruitment/pipeline/candidates/1/stage').send({ stage_id: 2 })).status).toBe(404);
  });
});

describe('Pipeline: withdrawing a candidate', () => {
  const url = '/api/recruitment/pipeline/candidates/1/withdraw';

  it('the manager of the candidate\'s stage withdraws them (stage managers reject and withdraw alike, no approve key)', async () => {
    const res = await (await ownScope(EDIT)).put(url);
    expect(res.status).toBe(200);
    expect(pipeline.withdrawCandidate).toHaveBeenCalledWith(1, { stage_id: 1, status: 'applied' });
  });

  it('a recruitment manager withdraws a candidate from any stage of their recruitment', async () => {
    recruitments.findById.mockResolvedValue({ ...RECRUITMENT, manager_ids: [7] } as never);
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve({ ...stageById(id), manager_ids: [] } as never));
    expect((await (await ownScope(EDIT)).put(url)).status).toBe(200);
  });

  it('someone who manages neither the stage nor the recruitment is refused', async () => {
    recruitments.findStageById.mockImplementation((id: number) => Promise.resolve({ ...stageById(id), manager_ids: [99] } as never));
    const res = await (await ownScope(EDIT)).put(url);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/don't manage this candidate's stage/);
    expect(pipeline.withdrawCandidate).not.toHaveBeenCalled();
  });

  it('company-wide scope (HR) needs the approve key, like rejecting or hiring', async () => {
    expect((await (await allScope(EDIT)).put(url)).status).toBe(403);
    expect((await (await allScope(EDIT, APPROVE)).put(url)).status).toBe(200);
  });

  it('refuses a candidacy that is already finished', async () => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, status: 'rejected' } as never);
    const res = await (await allScope(EDIT, APPROVE)).put(url);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already rejected/);
  });

  it('says so when someone else moved or closed the candidate first', async () => {
    pipeline.withdrawCandidate.mockResolvedValue({ withdrawn: false, status: 'rejected', stage_id: 4 });
    const res = await (await allScope(EDIT, APPROVE)).put(url);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already rejected by someone else/);
  });

  it('needs the pipeline edit key', async () => {
    expect((await (await allScope(VIEW)).put(url)).status).toBe(403);
  });
});

describe('Pipeline: rejecting a candidate from any stage', () => {
  const url = '/api/recruitment/pipeline/candidates/1/reject';
  const WITHOUT_CANCELLED = [STAGE_APPLIED, STAGE_SCREEN, STAGE_HIRED];
  beforeEach(() => { recruitments.listStages.mockResolvedValue(WITHOUT_CANCELLED as never); });

  it.each([[1, 'applied'], [2, 'in_progress']])('with no Cancelled stage, rejects them in the stage they are in (stage %i) and tells open screens to reload', async (stageId, status) => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, stage_id: stageId, status } as never);
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1, from_stage_id: stageId });
    expect(res.status).toBe(200);
    expect(pipeline.rejectCandidate).toHaveBeenCalledWith(1, 1, { stage_id: stageId, status });
    expect(pipeline.moveCandidate).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledWith('recruitment');
  });

  it('with a Cancelled stage, moves them into it as dropping them there does', async () => {
    recruitments.listStages.mockResolvedValue([...WITHOUT_CANCELLED, STAGE_CANCELLED] as never);
    const res = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1 });
    expect(res.status).toBe(200);
    expect(pipeline.moveCandidate).toHaveBeenCalledWith(1, 4, 5, { stage_id: 1, status: 'applied' }, { status: 'rejected', rejection_reason_id: 1 });
    expect(pipeline.rejectCandidate).not.toHaveBeenCalled();
  });

  it('needs a reason that still exists', async () => {
    const missing = await (await allScope(EDIT, APPROVE)).put(url).send({});
    expect(missing.status).toBe(422);
    expect(missing.body.errors.rejection_reason_id).toMatch(/Choose why/);
    rejectionReasons.findById.mockResolvedValue(undefined);
    const gone = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1 });
    expect(gone.status).toBe(422);
    expect(gone.body.errors.rejection_reason_id).toMatch(/no longer exists/);
    expect(pipeline.rejectCandidate).not.toHaveBeenCalled();
  });

  it('the stage\'s manager may, without the approve key; someone who manages neither the stage nor the recruitment may not', async () => {
    expect((await (await ownScope(EDIT)).put(url).send({ rejection_reason_id: 1 })).status).toBe(200);
    pipeline.rejectCandidate.mockClear();
    recruitments.findStageById.mockResolvedValue({ ...STAGE_APPLIED, manager_ids: [99] } as never);
    const res = await (await ownScope(EDIT)).put(url).send({ rejection_reason_id: 1 });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/don't manage this candidate's stage/);
    expect(pipeline.rejectCandidate).not.toHaveBeenCalled();
  });

  it('company-wide scope (HR) needs the approve key, and a viewer is refused', async () => {
    expect((await (await allScope(EDIT)).put(url).send({ rejection_reason_id: 1 })).status).toBe(403);
    expect((await (await allScope(VIEW)).put(url).send({ rejection_reason_id: 1 })).status).toBe(403);
    expect(pipeline.rejectCandidate).not.toHaveBeenCalled();
  });

  it.each(['hired', 'rejected', 'withdrawn'])('refuses a candidate who is already %s', async (status) => {
    pipeline.candidateForMove.mockResolvedValue({ ...CANDIDATE, status } as never);
    const res = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(new RegExp(`already ${status}`));
  });

  it('says so when someone else moved or closed the candidate first', async () => {
    const stale = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1, from_stage_id: 2 });
    expect(stale.status).toBe(409);
    expect(stale.body.message).toMatch(/already moved to "Applied" by someone else/);
    pipeline.rejectCandidate.mockResolvedValue({ rejected: false, status: 'withdrawn' });
    const raced = await (await allScope(EDIT, APPROVE)).put(url).send({ rejection_reason_id: 1 });
    expect(raced.status).toBe(409);
    expect(raced.body.message).toMatch(/already withdrawn by someone else/);
  });
});

describe('Pipeline: board cards say who may reject or withdraw them', () => {
  it('offers Reject in every stage before the end when the pipeline has no Cancelled stage, with no stage to move them into', async () => {
    recruitments.listStages.mockResolvedValue([STAGE_APPLIED, STAGE_SCREEN, STAGE_HIRED] as never);
    candidates.forBoard.mockResolvedValue([1, 2, 3].map((stageId) => (
      { id: stageId, name: `Candidate ${stageId}`, stage_id: stageId, status: stageId === 3 ? 'hired' : 'in_progress', recruitment_id: 9, applied_via: 'manual', created_by: 5 })) as never);
    const res = await (await allScope(VIEW, EDIT, APPROVE)).get('/api/recruitment/pipeline/9');
    expect(res.body.candidates.map((candidate: { can: { reject: boolean } }) => candidate.can.reject)).toEqual([true, true, false]);
    expect(res.body.candidates[0].reject_stage_id).toBeNull();
  });

  it('a stage manager gets Reject and Withdraw on a candidate in their stage, with the Cancelled stage to reject into', async () => {
    candidates.forBoard.mockResolvedValue([{ id: 1, name: 'Nina', stage_id: 1, status: 'applied', recruitment_id: 9, applied_via: 'manual', created_by: 5 }] as never);
    const res = await (await ownScope(VIEW, EDIT)).get('/api/recruitment/pipeline/9');
    expect(res.body.candidates[0].can).toEqual(expect.objectContaining({ reject: true, withdraw: true }));
    expect(res.body.candidates[0].reject_stage_id).toBe(4);
  });

  it('nobody gets them on a stage they do not manage, nor on a candidate who is already finished', async () => {
    recruitments.listStages.mockResolvedValue([{ ...STAGE_APPLIED, manager_ids: [99] }, STAGE_SCREEN, STAGE_HIRED, STAGE_CANCELLED] as never);
    candidates.forBoard.mockResolvedValue([
      { id: 1, name: 'Nina', stage_id: 1, status: 'applied', recruitment_id: 9, applied_via: 'manual', created_by: 5 },
      { id: 2, name: 'Omar', stage_id: 2, status: 'hired', recruitment_id: 9, applied_via: 'manual', created_by: 5 },
    ] as never);
    const res = await (await ownScope(VIEW, EDIT)).get('/api/recruitment/pipeline/9');
    expect(res.body.candidates.map((candidate: { can: { reject: boolean; withdraw: boolean } }) => [candidate.can.reject, candidate.can.withdraw])).toEqual([[false, false], [false, false]]);
  });
});
