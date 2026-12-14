import { describe, expect, it } from 'vitest';
import { documentUploadSchema } from '@/modules/employee/submodules/requests/schemas/request.schema';

const today = () => new Date().toISOString().slice(0, 10);
const problems = (patch: Partial<{ issue_date: string; expiry_date: string }>, hasSavedFile = true) => {
  const result = documentUploadSchema(hasSavedFile).safeParse({ file: [], issue_date: '', expiry_date: '', ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('document upload form rules', () => {
  it('accepts no dates at all (both are optional)', () => {
    expect(problems({})).toEqual({});
  });

  it('refuses an issue date in the future', () => {
    expect(problems({ issue_date: '2099-01-01' }).issue_date).toBe('Issue date cannot be in the future');
    expect(problems({ issue_date: today() })).toEqual({});
  });

  it('refuses an expiry date before the issue date', () => {
    expect(problems({ issue_date: '2020-06-01', expiry_date: '2020-01-01' }).expiry_date).toBe('Expiry date must be on or after the issue date');
    expect(problems({ issue_date: '2020-01-01', expiry_date: '2020-06-01' })).toEqual({});
  });
});
