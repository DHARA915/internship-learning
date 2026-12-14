import { z } from 'zod';
import { CANDIDATE_STATUSES } from '../../types/recruitment/recruitment.types.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

/** Candidates list: search, recruitment/status/source filters and paging. */
export const candidateQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  recruitment_id: optionalId,
  status: z.enum(CANDIDATE_STATUSES).optional().catch(undefined),
  source_id: optionalId,
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type CandidateQuery = z.infer<typeof candidateQuerySchema>;

/** A new application. The stage is set automatically (the recruitment's initial stage); moving it is Step 6 (Pipeline board). */
export const candidateCreateSchema = z.object({
  recruitment_id: id,
  name: z.string({ error: 'Enter the candidate\'s name' }).trim().min(1, 'Enter the candidate\'s name').max(150, 'Use at most 150 characters'),
  email: z.email('Enter a valid email address').trim().max(150, 'Use at most 150 characters'),
  phone: z.string().trim().refine((value) => value === '' || /^\d{10}$/.test(value), 'Enter a 10-digit phone number').nullish().transform((value) => value || null),
  source_id: optionalId.transform((value) => value ?? null),
  cover_note: optionalText(5000),
});
export type CandidateCreateInput = z.infer<typeof candidateCreateSchema>;

/** Editing: name/contact/source/note plus the status. A rejected status needs a reason; any other status must not carry one. */
export const candidateUpdateSchema = z.object({
  name: candidateCreateSchema.shape.name,
  email: candidateCreateSchema.shape.email,
  phone: candidateCreateSchema.shape.phone,
  source_id: candidateCreateSchema.shape.source_id,
  cover_note: optionalText(5000),
  status: z.enum(CANDIDATE_STATUSES, { error: 'Choose a status' }),
  rejection_reason_id: optionalId.transform((value) => value ?? null),
}).superRefine((value, context) => {
  if (value.status === 'rejected' && !value.rejection_reason_id) {
    context.addIssue({ code: 'custom', path: ['rejection_reason_id'], message: 'Choose why the candidate was rejected' });
  }
  if (value.status !== 'rejected' && value.rejection_reason_id) {
    context.addIssue({ code: 'custom', path: ['rejection_reason_id'], message: 'A rejection reason only applies when the status is Rejected' });
  }
});
export type CandidateUpdateInput = z.infer<typeof candidateUpdateSchema>;

/** A note kept on a candidate. */
export const candidateNoteSchema = z.object({
  description: z.string({ error: 'Enter the note' }).trim().min(1, 'Enter the note').max(2000, 'Use at most 2000 characters'),
});
export type CandidateNoteInput = z.infer<typeof candidateNoteSchema>;

/** Adding a candidate to a skill zone pool. */
export const candidateSkillZoneSchema = z.object({
  skill_zone_id: id,
  reason: optionalText(1000),
});
export type CandidateSkillZoneInput = z.infer<typeof candidateSkillZoneSchema>;
