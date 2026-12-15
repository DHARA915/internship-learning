import { z } from 'zod';
import { CANDIDATE_STATUSES } from '../types/candidate.types';

const today = () => new Date().toISOString().slice(0, 10);
/** `today - 18 years`, for the "at least 18" check below. */
const adultCutoff = () => { const date = new Date(); date.setFullYear(date.getFullYear() - 18); return date.toISOString().slice(0, 10); };

/**
 * Add Candidate / Edit Candidate (one schema, two modes). The recruitment is fixed at create and never edited afterwards (its stage moves only on the
 * Pipeline board). A resume is required on create; on edit it may be left as the one already on file. A Rejected status needs a reason; any other must not carry one.
 */
export const candidateSchema = (mode: 'create' | 'edit', hasSavedResume: boolean) => z.object({
  recruitment_id: z.string().min(1, 'Choose a recruitment'),
  name: z.string().trim().min(1, "Enter the candidate's name").max(150, 'Use at most 150 characters'),
  email: z.email('Enter a valid email address').trim().max(150, 'Use at most 150 characters'),
  phone: z.string().trim(),
  source_id: z.string(),
  cover_note: z.string().trim().max(5000, 'Use at most 5000 characters'),
  gender: z.string(),
  dob: z.string(),
  portfolio_url: z.string().trim().max(200, 'Use at most 200 characters'),
  address: z.string().trim().max(255, 'Use at most 255 characters'),
  city: z.string().trim().max(30, 'Use at most 30 characters'),
  state: z.string().trim().max(30, 'Use at most 30 characters'),
  country: z.string().trim().max(30, 'Use at most 30 characters'),
  zip: z.string().trim().max(30, 'Use at most 30 characters'),
  referred_by: z.string(),
  resume: z.instanceof(File).nullable(),
  status: z.enum(CANDIDATE_STATUSES),
  rejection_reason_id: z.string(),
}).superRefine((value, context) => {
  if (!value.phone) context.addIssue({ code: 'custom', path: ['phone'], message: "Enter the candidate's phone number" });
  else if (!/^\d{10}$/.test(value.phone)) context.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a 10-digit phone number' });
  if (!value.source_id) context.addIssue({ code: 'custom', path: ['source_id'], message: 'Choose a source' });
  if (!value.gender) context.addIssue({ code: 'custom', path: ['gender'], message: "Select the candidate's gender" });
  if (!value.dob) context.addIssue({ code: 'custom', path: ['dob'], message: "Enter the candidate's date of birth" });
  else if (value.dob > today()) context.addIssue({ code: 'custom', path: ['dob'], message: 'Date of birth cannot be in the future' });
  else if (value.dob > adultCutoff()) context.addIssue({ code: 'custom', path: ['dob'], message: 'The candidate must be at least 18 years old' });
  if (value.portfolio_url && !z.url().safeParse(value.portfolio_url).success) context.addIssue({ code: 'custom', path: ['portfolio_url'], message: 'Enter a valid URL' });
  if (!value.address) context.addIssue({ code: 'custom', path: ['address'], message: "Enter the candidate's address" });
  if (!value.city) context.addIssue({ code: 'custom', path: ['city'], message: "Enter the candidate's city" });
  if (!value.state) context.addIssue({ code: 'custom', path: ['state'], message: "Enter the candidate's state" });
  if (!value.country) context.addIssue({ code: 'custom', path: ['country'], message: "Enter the candidate's country" });
  if (!value.zip) context.addIssue({ code: 'custom', path: ['zip'], message: "Enter the candidate's zip code" });
  if (mode === 'create' && !value.resume) context.addIssue({ code: 'custom', path: ['resume'], message: 'Attach the resume' });
  if (mode === 'edit' && !value.resume && !hasSavedResume) context.addIssue({ code: 'custom', path: ['resume'], message: 'Attach the resume' });
  if (mode === 'edit' && value.status === 'rejected' && !value.rejection_reason_id) context.addIssue({ code: 'custom', path: ['rejection_reason_id'], message: 'Choose why the candidate was rejected' });
  if (mode === 'edit' && value.status !== 'rejected' && value.rejection_reason_id) context.addIssue({ code: 'custom', path: ['rejection_reason_id'], message: 'A rejection reason only applies when the status is Rejected' });
});
export type CandidateValues = z.infer<ReturnType<typeof candidateSchema>>;

/** A note kept on a candidate. */
export const candidateNoteSchema = z.object({
  description: z.string().trim().min(1, 'Enter the note').max(2000, 'Use at most 2000 characters'),
});
export type CandidateNoteValues = z.infer<typeof candidateNoteSchema>;

/** Adding a candidate to a skill zone pool. */
export const candidateSkillZoneSchema = z.object({
  skill_zone_id: z.string().min(1, 'Choose a skill zone'),
  reason: z.string().trim().max(1000, 'Use at most 1000 characters'),
});
export type CandidateSkillZoneValues = z.infer<typeof candidateSkillZoneSchema>;
