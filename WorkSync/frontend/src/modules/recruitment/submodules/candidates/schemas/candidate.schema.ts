import { z } from 'zod';
import { candidateDetailsShape, checkCandidateDetails } from '@/components/common/candidate-details';
import { CANDIDATE_STATUSES } from '../types/candidate.types';

/**
 * Add Candidate / Edit Candidate (one schema, two modes). The personal details are the shared candidate block (`candidateDetailsShape`, also used by the careers
 * page's apply form). The recruitment is fixed at create and never edited afterwards (its stage moves only on the Pipeline board). A resume is required on create;
 * on edit it may be left as the one already on file. A Rejected status needs a reason; any other must not carry one.
 */
export const candidateSchema = (mode: 'create' | 'edit', hasSavedResume: boolean) => z.object({
  ...candidateDetailsShape,
  recruitment_id: z.string().min(1, 'Choose a recruitment'),
  cover_note: z.string().trim().max(5000, 'Use at most 5000 characters'),
  resume: z.instanceof(File).nullable(),
  status: z.enum(CANDIDATE_STATUSES),
  rejection_reason_id: z.string(),
}).superRefine((value, context) => {
  checkCandidateDetails(value, context, 'candidate');
  if (!value.source_id) context.addIssue({ code: 'custom', path: ['source_id'], message: 'Choose a source' });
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
});
export type CandidateSkillZoneValues = z.infer<typeof candidateSkillZoneSchema>;
