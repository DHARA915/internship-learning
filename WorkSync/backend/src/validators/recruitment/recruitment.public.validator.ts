import { z } from 'zod';
import { EMPLOYMENT_TYPES } from '../../types/recruitment/recruitment.types.js';
import { candidateCreateSchema } from './recruitment.candidate.validator.js';

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

/** Public careers page: open + published recruitments only, search, filters (employment type, location, years of experience, a minimum salary) and paging. */
export const publicOpeningQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  employment_type: z.enum(EMPLOYMENT_TYPES).optional().catch(undefined),
  location: z.string().trim().max(150).optional(),
  experience: z.coerce.number().int().min(0).max(60).optional().catch(undefined),
  min_salary: z.coerce.number().int().min(0).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type PublicOpeningQuery = z.infer<typeof publicOpeningQuerySchema>;

/**
 * A public application: the same fields as the authenticated Add Candidate form, minus what only HR chooses — the
 * recruitment (fixed by the opening the applicant is on) and the source (always "Company Careers Page"). "Referred By" (an employee HR picks) becomes
 * a free-text, optional `referral_name` the applicant types.
 */
export const publicApplySchema = candidateCreateSchema.omit({ recruitment_id: true, source_id: true, referred_by: true }).extend({ referral_name: optionalText(150) });
export type PublicApplyInput = z.infer<typeof publicApplySchema>;
