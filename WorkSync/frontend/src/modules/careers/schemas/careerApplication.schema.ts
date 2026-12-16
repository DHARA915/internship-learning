import { z } from 'zod';
import { candidateDetailsShape, checkCandidateDetails } from '@/components/common/candidate-details';

/**
 * The public careers page's apply form: the same candidate details block the authenticated Add Candidate form uses (`candidateDetailsShape`), with the
 * wording addressed to the applicant. The source and stage are fixed by the server, so only the optional referral name is the applicant's own choice.
 */
export const careerApplicationSchema = z.object({
  ...candidateDetailsShape,
  cover_note: z.string().trim().max(5000, 'Use at most 5000 characters'),
  resume: z.instanceof(File).nullable(),
}).superRefine((value, context) => {
  checkCandidateDetails(value, context, 'applicant');
  if (!value.resume) context.addIssue({ code: 'custom', path: ['resume'], message: 'Attach your resume' });
});
export type CareerApplicationValues = z.infer<typeof careerApplicationSchema>;
