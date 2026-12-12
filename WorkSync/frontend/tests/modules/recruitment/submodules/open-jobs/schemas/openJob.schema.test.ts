import { describe, expect, it } from 'vitest';
import { openJobSchema, type OpenJobValues } from '@/modules/recruitment/submodules/open-jobs/schemas/openJob.schema';

const VALID: OpenJobValues = {
  title: 'Backend Engineer', department_id: '1', job_position_id: '2', vacancies: '2', employment_type: 'full_time', status: 'draft',
  location: 'Remote', experience_min: '1', experience_max: '4', description: '', requirements: '', closing_date: '2027-03-01',
};
const problems = (patch: Partial<OpenJobValues>) => {
  const result = openJobSchema.safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('open job form rules', () => {
  it('accepts a complete job, with department and job position optional', () => {
    expect(problems({})).toEqual({});
    expect(problems({ department_id: '', job_position_id: '', location: '', experience_min: '', experience_max: '', closing_date: '' })).toEqual({});
  });

  it('says what is missing under each field', () => {
    expect(problems({ title: ' ', employment_type: '', status: '' })).toEqual({
      title: 'Enter the job title', employment_type: 'Choose the employment type', status: 'Choose a status',
    });
  });

  it('vacancies is a whole number of at least 1 and at most 999', () => {
    expect(problems({ vacancies: '' }).vacancies).toBe('Enter how many vacancies (a whole number)');
    expect(problems({ vacancies: '2.5' }).vacancies).toBe('Enter how many vacancies (a whole number)');
    expect(problems({ vacancies: '0' }).vacancies).toBe('Enter at least 1 vacancy');
    expect(problems({ vacancies: '1000' }).vacancies).toBe('Use at most 999 vacancies');
  });

  it('refuses a maximum experience below the minimum', () => {
    expect(problems({ experience_min: '5', experience_max: '2' }).experience_max).toBe('The maximum cannot be below the minimum');
    expect(problems({ experience_min: '2', experience_max: '5' })).toEqual({});
  });
});
