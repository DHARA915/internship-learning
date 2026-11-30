import { z } from 'zod';

const isHttpUrl = (v: string) => {
  try {
    const { protocol } = new URL(v);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

/** Optional text: '' or missing becomes null, otherwise trimmed. */
const optionalText = (max: number) =>
  z.string().trim().max(max, `Must be at most ${max} characters`).transform((v) => (v === '' ? null : v)).nullish();

const imageUrl = z
  .string()
  .trim()
  .max(500, 'Must be at most 500 characters')
  .refine((v) => v === '' || isHttpUrl(v), 'Enter a valid http(s) URL')
  .transform((v) => (v === '' ? null : v))
  .nullish();

export const createVenueSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(160, 'Name must be at most 160 characters'),
  city: z.string().trim().min(2, 'City must be at least 2 characters').max(100, 'City must be at most 100 characters'),
  address: optionalText(500),
  imageUrl,
});

/** PATCH: any subset of the fields, but at least one. */
export const updateVenueSchema = createVenueSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const venueIdParamSchema = z.object({ id: z.uuid('Invalid venue id') });

export type CreateVenueInput = z.infer<typeof createVenueSchema>;
export type UpdateVenueInput = z.infer<typeof updateVenueSchema>;