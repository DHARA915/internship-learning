import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);
/** `today - 18 years`, for the "at least 18" check below. */
const adultCutoff = () => { const date = new Date(); date.setFullYear(date.getFullYear() - 18); return date.toISOString().slice(0, 10); };

/** The public careers page's apply form: the same candidate details the authenticated Add Candidate form collects, minus what only HR chooses. */
export const careerApplicationSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(150, 'Use at most 150 characters'),
  email: z.email('Enter a valid email address').trim().max(150, 'Use at most 150 characters'),
  phone: z.string().trim(),
  cover_note: z.string().trim().max(5000, 'Use at most 5000 characters'),
  gender: z.string(),
  dob: z.string(),
  portfolio_url: z.string().trim().max(200, 'Use at most 200 characters'),
  address: z.string().trim().max(255, 'Use at most 255 characters'),
  city: z.string().trim().max(30, 'Use at most 30 characters'),
  state: z.string().trim().max(30, 'Use at most 30 characters'),
  country: z.string().trim().max(30, 'Use at most 30 characters'),
  zip: z.string().trim().max(30, 'Use at most 30 characters'),
  resume: z.instanceof(File).nullable(),
}).superRefine((value, context) => {
  if (!value.phone) context.addIssue({ code: 'custom', path: ['phone'], message: 'Enter your phone number' });
  else if (!/^\d{10}$/.test(value.phone)) context.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a 10-digit phone number' });
  if (!value.gender) context.addIssue({ code: 'custom', path: ['gender'], message: 'Select your gender' });
  if (!value.dob) context.addIssue({ code: 'custom', path: ['dob'], message: 'Enter your date of birth' });
  else if (value.dob > today()) context.addIssue({ code: 'custom', path: ['dob'], message: 'Date of birth cannot be in the future' });
  else if (value.dob > adultCutoff()) context.addIssue({ code: 'custom', path: ['dob'], message: 'You must be at least 18 years old to apply' });
  if (value.portfolio_url && !z.url().safeParse(value.portfolio_url).success) context.addIssue({ code: 'custom', path: ['portfolio_url'], message: 'Enter a valid URL' });
  if (!value.address) context.addIssue({ code: 'custom', path: ['address'], message: 'Enter your address' });
  if (!value.city) context.addIssue({ code: 'custom', path: ['city'], message: 'Enter your city' });
  if (!value.state) context.addIssue({ code: 'custom', path: ['state'], message: 'Enter your state' });
  if (!value.country) context.addIssue({ code: 'custom', path: ['country'], message: 'Enter your country' });
  if (!value.zip) context.addIssue({ code: 'custom', path: ['zip'], message: 'Enter your zip code' });
  if (!value.resume) context.addIssue({ code: 'custom', path: ['resume'], message: 'Attach your resume' });
});
export type CareerApplicationValues = z.infer<typeof careerApplicationSchema>;
