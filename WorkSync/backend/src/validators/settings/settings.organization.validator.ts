import { z } from 'zod';
import { ZIP_MESSAGE, ZIP_PATTERN } from '../../utils/zipCode.js';

/** Settings → Organization lists, as used in URLs (/api/organization/:type). */
export const ORG_TYPES = ['companies', 'departments', 'job-positions', 'job-roles'] as const;
export type OrgType = (typeof ORG_TYPES)[number];
export const isOrgType = (currentText: string): currentText is OrgType => (ORG_TYPES as readonly string[]).includes(currentText);

const id = z.coerce.number().int().positive();
const name = (label: string) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(100, 'Use at most 100 characters');
const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((value) => value || null);
const optionalId = z.union([id, z.literal(''), z.null()]).optional().transform((value) => (value ? Number(value) : null));
const requiredId = (label: string) => z.union([id, z.literal(''), z.null()], { error: `${label} is required` })
  .refine((value) => !!value, `${label} is required`).transform((value) => Number(value));

export const ORG_SCHEMAS = {
  companies: z.object({
    name: name('Company'),
    is_hq: z.boolean().default(false),
    address: text(255), country: text(100), state: text(100), city: text(100),
    zip: text(20).refine((value) => value === null || ZIP_PATTERN.test(value), ZIP_MESSAGE),
  }),
  departments: z.object({ name: name('Department'), manager_id: optionalId }),
  'job-positions': z.object({ name: name('Job position'), department_id: requiredId('Department') }),
  'job-roles': z.object({ name: name('Job role'), job_position_id: requiredId('Job position') }),
} satisfies Record<OrgType, z.ZodType>;

export type OrgInput<T extends OrgType = OrgType> = z.infer<(typeof ORG_SCHEMAS)[T]>;

export const orgQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
});
export type OrgQuery = z.infer<typeof orgQuerySchema>;

export const orgBulkDeleteSchema = z.object({ ids: z.array(id).min(1, 'Select at least one row').max(200).transform((ids) => [...new Set(ids)]) });
