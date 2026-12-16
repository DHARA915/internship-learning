import { z } from 'zod';
import { ZIP_MESSAGE, ZIP_PATTERN } from '@/utils/zipCode';

const today = () => new Date().toISOString().slice(0, 10);
/** `today - 18 years`, for the "at least 18" check. */
const adultCutoff = () => { const date = new Date(); date.setFullYear(date.getFullYear() - 18); return date.toISOString().slice(0, 10); };

/**
 * The personal details every candidate gives, whoever fills the form in: HR on Add Candidate, or the applicant on the careers page. Each value is kept as text
 * (selects and dates too); `source_id`, `referred_by` and `referral_name` belong to one side each (see `CandidateDetailsFields`) and stay empty on the other.
 */
export const candidateDetailsShape = {
  name: z.string().trim().max(150, 'Use at most 150 characters'),
  email: z.email('Enter a valid email address').trim().max(150, 'Use at most 150 characters'),
  phone: z.string().trim(),
  gender: z.string(),
  dob: z.string(),
  portfolio_url: z.string().trim().max(200, 'Use at most 200 characters'),
  address: z.string().trim().max(255, 'Use at most 255 characters'),
  city: z.string().trim().max(30, 'Use at most 30 characters'),
  state: z.string().trim().max(30, 'Use at most 30 characters'),
  country: z.string().trim().max(30, 'Use at most 30 characters'),
  zip: z.string().trim(),
  source_id: z.string(),
  referred_by: z.string(),
  referral_name: z.string().trim().max(150, 'Use at most 150 characters'),
};
export type CandidateDetailsValues = { [Key in keyof typeof candidateDetailsShape]: string };

/** Whose details these are, for the wording of the messages ("Enter the candidate's name" / "Enter your name"). */
export type DetailsWording = 'candidate' | 'applicant';

/** The rules that need more than one value or a custom message: required fields, phone and zip digits, age, portfolio link. */
export function checkCandidateDetails(value: CandidateDetailsValues, context: z.RefinementCtx, wording: DetailsWording) {
  const issue = (path: keyof CandidateDetailsValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  const own = wording === 'candidate' ? "the candidate's" : 'your';
  if (!value.name) issue('name', wording === 'candidate' ? "Enter the candidate's name" : 'Enter your name');
  if (!value.phone) issue('phone', `Enter ${own} phone number`);
  else if (!/^\d{10}$/.test(value.phone)) issue('phone', 'Enter a 10-digit phone number');
  if (!value.gender) issue('gender', wording === 'candidate' ? "Select the candidate's gender" : 'Select your gender');
  if (!value.dob) issue('dob', `Enter ${own} date of birth`);
  else if (value.dob > today()) issue('dob', 'Date of birth cannot be in the future');
  else if (value.dob > adultCutoff()) issue('dob', wording === 'candidate' ? 'The candidate must be at least 18 years old' : 'You must be at least 18 years old to apply');
  if (value.portfolio_url && !z.url().safeParse(value.portfolio_url).success) issue('portfolio_url', 'Enter a valid URL');
  if (!value.address) issue('address', `Enter ${own} address`);
  if (!value.city) issue('city', `Enter ${own} city`);
  if (!value.state) issue('state', `Enter ${own} state`);
  if (!value.country) issue('country', `Enter ${own} country`);
  if (!value.zip) issue('zip', `Enter ${own} zip code`);
  else if (!ZIP_PATTERN.test(value.zip)) issue('zip', ZIP_MESSAGE);
}
