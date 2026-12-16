import { describe, expect, it } from 'vitest';
import { openJobSchema, type OpenJobValues } from '@/modules/recruitment/submodules/open-jobs/schemas/openJob.schema';

const VALID: OpenJobValues = {
  title: 'Backend Engineer', department_id: '1', job_position_id: '2', vacancies: '2', employment_type: 'full_time', status: 'draft',
  location: 'Remote', experience_min: '1', experience_max: '4', salary_min: '', salary_max: '', description: '', requirements: '', closing_date: '2027-03-01', open_now: false,
};
const problems = (patch: Partial<OpenJobValues>, originalClosingDate: string | null = null) => {
  const result = openJobSchema(originalClosingDate).safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('open job number limits', () => {
  it('keeps experience within 60 years and salary within 100,000,000, as the server does', () => {
    expect(problems({ experience_min: '61' }).experience_min).toBe('Use at most 60 years');
    expect(problems({ experience_max: '61' }).experience_max).toBe('Use at most 60 years');
    expect(problems({ salary_min: '100000001' }).salary_min).toBe('Use at most 100,000,000');
    expect(problems({ salary_max: '100000000' })).toEqual({});
  });
});

describe('open job form rules', () => {
  it('accepts a complete job, with department, job position, location and max experience optional', () => {
    expect(problems({})).toEqual({});
    expect(problems({ department_id: '', job_position_id: '', location: '', experience_max: '' })).toEqual({});
  });

  it('requires the minimum experience and the closing date', () => {
    expect(problems({ experience_min: '' }).experience_min).toBe('Enter the minimum years of experience (0 if none)');
    expect(problems({ experience_min: '0' })).toEqual({});
    expect(problems({ closing_date: '' }).closing_date).toBe('Enter the application closing date');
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

  it('refuses a newly chosen closing date in the past, but keeps a job\'s own past closing date until it is actually changed', () => {
    expect(problems({ closing_date: '2020-01-01' }).closing_date).toBe('Choose a closing date that is today or later; 2020-01-01 has already passed.');
    expect(problems({ closing_date: '2020-01-01' }, '2020-01-01')).toEqual({});
    expect(problems({ closing_date: '2020-02-02' }, '2020-01-01').closing_date).toBe('Choose a closing date that is today or later; 2020-02-02 has already passed.');
  });
});
