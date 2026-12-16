import { describe, expect, it } from 'vitest';
import { mayMoveNext, nextStageOf } from '../../../../src/services/recruitment/recruitment.candidate.steps.js';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';
import type { RecruitmentStage } from '../../../../src/types/recruitment/recruitment.types.js';

const stage = (id: number, sequence: number, stage_type: RecruitmentStage['stage_type'], manager_ids: number[] = []): RecruitmentStage => (
  { id, recruitment_id: 9, name: `Stage ${id}`, stage_type, sequence, manager_ids, created_at: '' }
);
const APPLIED = stage(1, 1, 'initial', [7]);
const INTERVIEW = stage(2, 2, 'interview');
const HIRED = stage(3, 3, 'hired');
const CANCELLED = stage(4, 4, 'cancelled');
const STAGES = [CANCELLED, HIRED, INTERVIEW, APPLIED];

const access = (scope: 'all' | 'own', ...keys: string[]): ResolvedAccess => (
  { employeeId: 7, all: false, roles: [], grants: Object.fromEntries(keys.map((key) => [key, scope])), fields: {} as ResolvedAccess['fields'] }
);
const EDIT = 'recruitment.pipeline.edit';
const APPROVE = 'recruitment.pipeline.approve';
const RECRUITMENT = { manager_ids: [] as number[] };

describe('nextStageOf', () => {
  it('is the next stage by order, whatever order the stages arrive in', () => {
    expect(nextStageOf(STAGES, { stage_id: 1 })?.id).toBe(2);
    expect(nextStageOf(STAGES, { stage_id: 2 })?.id).toBe(3);
  });

  it('skips a Cancelled stage: rejecting has its own action', () => {
    expect(nextStageOf([APPLIED, CANCELLED, INTERVIEW], { stage_id: 1 })?.id).toBe(2);
  });

  it('is nothing for a candidate whose process is finished, or on the last stage', () => {
    expect(nextStageOf(STAGES, { stage_id: 3 })).toBeNull();
    expect(nextStageOf(STAGES, { stage_id: 4 })).toBeNull();
    expect(nextStageOf([APPLIED, INTERVIEW], { stage_id: 2 })).toBeNull();
  });
});

describe('mayMoveNext', () => {
  it('needs the pipeline edit key', () => {
    expect(mayMoveNext(access('all'), 7, RECRUITMENT, APPLIED, INTERVIEW)).toBe(false);
    expect(mayMoveNext(access('all', EDIT), 7, RECRUITMENT, APPLIED, INTERVIEW)).toBe(true);
  });

  it('with "all" scope, hiring also needs the approve key', () => {
    expect(mayMoveNext(access('all', EDIT), 7, RECRUITMENT, INTERVIEW, HIRED)).toBe(false);
    expect(mayMoveNext(access('all', EDIT, APPROVE), 7, RECRUITMENT, INTERVIEW, HIRED)).toBe(true);
  });

  it('with "own" scope, only out of a stage the person works', () => {
    expect(mayMoveNext(access('own', EDIT), 7, RECRUITMENT, APPLIED, INTERVIEW)).toBe(true);
    expect(mayMoveNext(access('own', EDIT), 7, RECRUITMENT, INTERVIEW, HIRED)).toBe(false);
  });

  it('with "own" scope, hiring only into a stage they work; a recruitment manager works every stage', () => {
    expect(mayMoveNext(access('own', EDIT), 7, { manager_ids: [7] }, INTERVIEW, HIRED)).toBe(true);
    expect(mayMoveNext(access('own', EDIT), 7, { manager_ids: [3] }, INTERVIEW, HIRED)).toBe(false);
  });
});
