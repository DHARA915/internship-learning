import { describe, expect, it } from 'vitest';
import { candidateSchema, type CandidateValues } from '@/modules/recruitment/submodules/candidates/schemas/candidate.schema';

const VALID: CandidateValues = {
  recruitment_id: '9', name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: '1', cover_note: 'Keen to join',
  resume: new File(['%PDF'], 'resume.pdf', { type: 'application/pdf' }), status: 'applied', rejection_reason_id: '',
};
const problems = (mode: 'create' | 'edit', hasSavedResume: boolean, patch: Partial<CandidateValues>) => {
  const result = candidateSchema(mode, hasSavedResume).safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('candidate form rules', () => {
  it('accepts a complete application on create', () => {
    expect(problems('create', false, {})).toEqual({});
  });

  it('requires a recruitment, name and a valid email', () => {
    expect(problems('create', false, { recruitment_id: '', name: ' ', email: 'not-an-email' })).toMatchObject({
      recruitment_id: 'Choose a recruitment', name: "Enter the candidate's name", email: 'Enter a valid email address',
    });
  });

  it('requires the phone number to be exactly 10 digits, with no letters or symbols', () => {
    expect(problems('create', false, { phone: 'n245hdwgdhwgeudhweiu' }).phone).toBe('Enter a 10-digit phone number');
    expect(problems('create', false, { phone: '98765432' }).phone).toBe('Enter a 10-digit phone number');
    expect(problems('create', false, { phone: '+91 9876543210' }).phone).toBe('Enter a 10-digit phone number');
    expect(problems('create', false, { phone: '9876543210' })).toEqual({});
    expect(problems('create', false, { phone: '' })).toEqual({});
  });

  it('requires a resume on create', () => {
    expect(problems('create', false, { resume: null }).resume).toBe('Attach the resume');
  });

  it('on edit, keeps the saved resume when no new file is chosen', () => {
    expect(problems('edit', true, { resume: null })).toEqual({});
    expect(problems('edit', false, { resume: null }).resume).toBe('Attach the resume');
  });

  it('a rejected status needs a reason; any other status must not carry one', () => {
    expect(problems('edit', true, { status: 'rejected', rejection_reason_id: '' }).rejection_reason_id).toBe('Choose why the candidate was rejected');
    expect(problems('edit', true, { status: 'rejected', rejection_reason_id: '2' })).toEqual({});
    expect(problems('edit', true, { status: 'applied', rejection_reason_id: '2' }).rejection_reason_id).toMatch(/only applies/);
  });

  it('a create form has no status rule (the server defaults it to Applied)', () => {
    expect(problems('create', false, { status: 'rejected', rejection_reason_id: '' })).toEqual({});
  });
});
