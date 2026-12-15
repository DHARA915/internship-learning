import { z } from 'zod';
import { STAGE_TYPES } from '../../types/recruitment/recruitment.types.js';

const name = (what: string, max: number) => z.string({ error: `Enter the ${what} name` }).trim().min(1, `Enter the ${what} name`).max(max, `Use at most ${max} characters`);

/** Lists: search by name, A-Z or Z-A, and (for the pickers) only the active rows. */
export const lookupQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
  active: z.enum(['true', 'false']).optional().catch(undefined),
});
export type LookupQuery = z.infer<typeof lookupQuerySchema>;

export const sourceSchema = z.object({ name: name('source', 100), is_active: z.boolean().default(true) });
export const rejectionReasonSchema = z.object({ name: name('rejection reason', 150), is_active: z.boolean().default(true) });
export const skillZoneSchema = z.object({
  name: name('skill zone', 100),
  description: z.string().trim().max(1000, 'Use at most 1000 characters').nullish().transform((text) => text || null),
  is_active: z.boolean().default(true),
});
export type NameInput = { name: string; is_active: boolean; description?: string | null };

export const stageTemplateQuerySchema = z.object({ search: z.string().trim().max(100).optional() });
export type StageTemplateQuery = z.infer<typeof stageTemplateQuerySchema>;

export const stageTemplateSchema = z.object({
  name: name('stage', 100),
  stage_type: z.enum(STAGE_TYPES, { error: 'Choose the stage type' }),
  // Empty = put it last.
  sequence: z.preprocess((value) => (value === '' || value === null ? undefined : value),
    z.coerce.number({ error: 'Enter the order as a whole number' }).int('Enter the order as a whole number').min(1, 'The order starts at 1').max(1000, 'Use an order up to 1000').optional()),
});
export type StageTemplateInput = z.infer<typeof stageTemplateSchema>;

export const stageTemplateReorderSchema = z.object({ stage_ids: z.array(z.coerce.number().int().positive()).min(1) });
export type StageTemplateReorderInput = z.infer<typeof stageTemplateReorderSchema>;
