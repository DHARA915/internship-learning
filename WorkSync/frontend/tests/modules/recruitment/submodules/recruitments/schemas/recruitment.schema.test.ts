import { describe, expect, it } from 'vitest';
import { recruitmentSchema, recruitmentStageSchema, type RecruitmentStageValues, type RecruitmentValues } from '@/modules/recruitment/submodules/recruitments/schemas/recruitment.schema';

const VALID: RecruitmentValues = { title: 'Backend Engineer - Round 1', description: '', vacancies: '2', start_date: '2027-02-01', end_date: '2027-03-01', status: 'open', manager_ids: [] };
const problems = (patch: Partial<RecruitmentValues>, originalStartDate: string | null = null) => {
  const result = recruitmentSchema(originalStartDate).safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('recruitment form rules', () => {
  it('accepts a complete recruitment, with dates optional', () => {
    expect(problems({})).toEqual({});
    expect(problems({ start_date: '', end_date: '' })).toEqual({});
  });

  it('says what is missing under each field', () => {
    expect(problems({ title: ' ', status: '' })).toEqual({ title: 'Enter a title', status: 'Choose a status' });
  });

  it('vacancies is a whole number of at least 1 and at most 999', () => {
    expect(problems({ vacancies: '' }).vacancies).toBe('Enter how many vacancies (a whole number)');
    expect(problems({ vacancies: '0' }).vacancies).toBe('Enter at least 1 vacancy');
    expect(problems({ vacancies: '1000' }).vacancies).toBe('Use at most 999 vacancies');
  });

  it('refuses an end date before the start date', () => {
    expect(problems({ start_date: '2027-03-01', end_date: '2027-02-01' }).end_date).toBe('The end date cannot be before the start date');
  });

  it('refuses a newly chosen start date in the past', () => {
    expect(problems({ start_date: '2020-01-01', end_date: '' }).start_date).toMatch(/Choose a start date that is today or later/);
  });

  it('leaves an already-past start date alone until it is actually changed', () => {
    expect(problems({ start_date: '2020-01-01', end_date: '' }, '2020-01-01')).toEqual({});
  });
});

const STAGE_VALID: RecruitmentStageValues = { name: 'Applied', stage_type: 'initial', sequence: '', manager_ids: [] };
const stageProblems = (patch: Partial<RecruitmentStageValues>) => {
  const result = recruitmentStageSchema.safeParse({ ...STAGE_VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('stage form rules', () => {
  it('accepts a stage with no explicit order (added last)', () => {
    expect(stageProblems({})).toEqual({});
  });

  it('says what is missing', () => {
    expect(stageProblems({ name: ' ', stage_type: '' })).toEqual({ name: 'Enter the stage name', stage_type: 'Choose a stage type' });
  });

  it('refuses an order that is not a whole number of at least 1', () => {
    expect(stageProblems({ sequence: '0' }).sequence).toBe('Enter a whole number, 1 or more');
    expect(stageProblems({ sequence: '1.5' }).sequence).toBe('Enter a whole number, 1 or more');
    expect(stageProblems({ sequence: '2' })).toEqual({});
  });
});
