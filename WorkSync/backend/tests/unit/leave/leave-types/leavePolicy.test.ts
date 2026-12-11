import { describe, expect, it } from 'vitest';
import { attachmentNeeded, eligibilityProblem, halfDayProblem, noticeProblem, type LeavePolicy } from '../../../../src/utils/leavePolicy.js';

const policy = (patch: Partial<LeavePolicy> = {}): LeavePolicy => ({
  name: 'Menstrual Leave', allow_half_day: true, min_notice_days: 0, eligible_gender: 'all', min_service_months: 0, require_attachment: false, attachment_after_days: null, ...patch,
});
const show = (date: string) => `on ${date}`;

describe('eligibilityProblem', () => {
  it('lets everybody take a type that is open to everyone, whatever their gender or service', () => {
    expect(eligibilityProblem(policy(), { gender: null, date_joining: null }, '2027-03-01', show)).toBeNull();
  });

  it('matches the gender ignoring case, and says who the type is for', () => {
    expect(eligibilityProblem(policy({ eligible_gender: 'female' }), { gender: 'Female', date_joining: null }, '2027-03-01', show)).toBeNull();
    expect(eligibilityProblem(policy({ eligible_gender: 'female' }), { gender: 'Male', date_joining: null }, '2027-03-01', show)).toBe('Menstrual Leave is open to women only.');
    expect(eligibilityProblem(policy({ name: 'Paternity Leave', eligible_gender: 'male' }), { gender: 'Female', date_joining: null }, '2027-03-01', show)).toBe('Paternity Leave is open to men only.');
  });

  it('asks HR to set the gender when a gender-restricted type is asked for and none is set', () => {
    expect(eligibilityProblem(policy({ eligible_gender: 'female' }), { gender: null, date_joining: null }, '2027-03-01', show)).toMatch(/no gender is set/);
  });

  it('counts the months of service from the joining date to the day the leave starts', () => {
    const rule = policy({ min_service_months: 6 });
    expect(eligibilityProblem(rule, { gender: null, date_joining: '2026-09-01' }, '2027-03-01', show)).toBeNull();
    expect(eligibilityProblem(rule, { gender: null, date_joining: '2026-09-02' }, '2027-03-01', show)).toBe('Menstrual Leave can be taken after 6 months of service: from on 2027-03-02.');
    expect(eligibilityProblem(policy({ min_service_months: 1 }), { gender: null, date_joining: '2026-09-02' }, '2026-09-30', show)).toMatch(/after 1 month of service/);
  });

  it('cannot check service without a joining date, and says so', () => {
    expect(eligibilityProblem(policy({ min_service_months: 3 }), { gender: null, date_joining: null }, '2027-03-01', show)).toMatch(/no joining date is set/);
  });
});

describe('noticeProblem', () => {
  it('needs no notice by default, and accepts a start that is far enough ahead', () => {
    expect(noticeProblem(policy(), '2027-03-01', '2027-03-01')).toBeNull();
    expect(noticeProblem(policy({ min_notice_days: 3 }), '2027-03-01', '2027-03-04')).toBeNull();
  });

  it('refuses a start that is too close, or in the past', () => {
    expect(noticeProblem(policy({ min_notice_days: 3 }), '2027-03-01', '2027-03-03')).toBe('Menstrual Leave must be asked for at least 3 days before it starts.');
    expect(noticeProblem(policy({ min_notice_days: 1 }), '2027-03-01', '2027-02-27')).toBe('Menstrual Leave must be asked for at least 1 day before it starts.');
  });
});

describe('halfDayProblem', () => {
  it('allows half days unless the type says no', () => {
    expect(halfDayProblem(policy(), 'first_half', 'full', true)).toBeNull();
    expect(halfDayProblem(policy({ allow_half_day: false }), 'full', 'full', false)).toBeNull();
  });

  it('refuses a half day at the start, and at the end only of a longer request (a one-day request uses the start part)', () => {
    const rule = policy({ allow_half_day: false });
    expect(halfDayProblem(rule, 'second_half', 'full', true)).toBe('Menstrual Leave does not allow half days.');
    expect(halfDayProblem(rule, 'full', 'first_half', false)).toBe('Menstrual Leave does not allow half days.');
    expect(halfDayProblem(rule, 'full', 'first_half', true)).toBeNull();
  });
});

describe('attachmentNeeded', () => {
  it('is always needed when the type says so, and otherwise only above its limit', () => {
    expect(attachmentNeeded({ require_attachment: true, attachment_after_days: null }, 0.5)).toBe(true);
    expect(attachmentNeeded({ require_attachment: false, attachment_after_days: null }, 30)).toBe(false);
    expect(attachmentNeeded({ require_attachment: false, attachment_after_days: 2 }, 2)).toBe(false);
    expect(attachmentNeeded({ require_attachment: false, attachment_after_days: 2 }, 2.5)).toBe(true);
  });
});
