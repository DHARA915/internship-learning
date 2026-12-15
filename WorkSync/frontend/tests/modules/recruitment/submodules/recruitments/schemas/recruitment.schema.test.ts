import { describe, expect, it } from 'vitest';
import { recruitmentSchema, recruitmentStageSchema, type RecruitmentStageValues, type RecruitmentValues } from '@/modules/recruitment/submodules/recruitments/schemas/recruitment.schema';

const VALID: RecruitmentValues = { title: 'Backend Engineer', description: '', start_date: '2027-02-01', status: 'open', manager_ids: [] };
const problems = (patch: Partial<RecruitmentValues>, originalStartDate: string | null = null) => {
  const result = recruitmentSchema(originalStartDate).safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('recruitment form rules', () => {
  it('accepts a complete recruitment, with the start date optional', () => {
    expect(problems({})).toEqual({});
    expect(problems({ start_date: '' })).toEqual({});
  });

  it('says what is missing under each field', () => {
    expect(problems({ title: ' ', status: '' })).toEqual({ title: 'Enter a title', status: 'Choose a status' });
  });

  it('refuses a newly chosen start date in the past', () => {
    expect(problems({ start_date: '2020-01-01' }).start_date).toMatch(/Choose a start date that is today or later/);
  });

  it('leaves an already-past start date alone until it is actually changed', () => {
    expect(problems({ start_date: '2020-01-01' }, '2020-01-01')).toEqual({});
  });
});

const STAGE_VALID: RecruitmentStageValues = { name: 'Applied', stage_type: 'initial', manager_ids: [] };
const stageProblems = (patch: Partial<RecruitmentStageValues>) => {
  const result = recruitmentStageSchema.safeParse({ ...STAGE_VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('stage form rules', () => {
  it('accepts a complete stage (its order is set by dragging it, not typed)', () => {
    expect(stageProblems({})).toEqual({});
  });

  it('says what is missing', () => {
    expect(stageProblems({ name: ' ', stage_type: '' })).toEqual({ name: 'Enter the stage name', stage_type: 'Choose a stage type' });
  });
});
