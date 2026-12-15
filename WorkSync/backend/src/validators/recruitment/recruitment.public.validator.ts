import { z } from 'zod';
import { candidateCreateSchema } from './recruitment.candidate.validator.js';

/** Public careers page: open + published recruitments only, search + paging. */
export const publicOpeningQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type PublicOpeningQuery = z.infer<typeof publicOpeningQuerySchema>;

/**
 * A public application: the same fields as the authenticated Add Candidate form, minus what only HR chooses — the
 * recruitment (fixed by the opening the applicant is on), the source (always "Company Careers Page") and "Referred By".
 */
export const publicApplySchema = candidateCreateSchema.omit({ recruitment_id: true, source_id: true, referred_by: true });
export type PublicApplyInput = z.infer<typeof publicApplySchema>;
