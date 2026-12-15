import { describe, expect, it } from 'vitest';
import { candidateSchema, type CandidateValues } from '@/modules/recruitment/submodules/candidates/schemas/candidate.schema';

const VALID: CandidateValues = {
  recruitment_id: '9', name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', source_id: '1', cover_note: 'Keen to join',
  gender: '', dob: '', portfolio_url: '', address: '', city: '', state: '', country: '', zip: '', referred_by: '',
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
  });

  it('requires a phone number', () => {
    expect(problems('create', false, { phone: '' }).phone).toBe("Enter the candidate's phone number");
  });

  it('accepts no gender, date of birth or portfolio link (all optional)', () => {
    expect(problems('create', false, {})).toEqual({});
  });

  it('refuses a date of birth in the future, or under 18 years ago', () => {
    expect(problems('create', false, { dob: '2099-01-01' }).dob).toBe('Date of birth cannot be in the future');
    const recentYear = new Date().getFullYear() - 5;
    expect(problems('create', false, { dob: `${recentYear}-01-01` }).dob).toBe('The candidate must be at least 18 years old');
    const adultYear = new Date().getFullYear() - 25;
    expect(problems('create', false, { dob: `${adultYear}-01-01` })).toEqual({});
  });

  it('refuses a portfolio link that is not a valid URL', () => {
    expect(problems('create', false, { portfolio_url: 'not-a-url' }).portfolio_url).toBe('Enter a valid URL');
    expect(problems('create', false, { portfolio_url: 'https://portfolio.example.com/nina' })).toEqual({});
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
