import { z } from 'zod';

const isHttpUrl = (v: string) => {
  try {
    const { protocol } = new URL(v);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

// mirrors backend/src/validators/venue.validator.ts (createVenueSchema)
export const venueFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(160, 'Name must be at most 160 characters'),
  city: z.string().trim().min(2, 'City must be at least 2 characters').max(100, 'City must be at most 100 characters'),
  address: z.string().trim().max(500, 'Must be at most 500 characters'),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Must be at most 500 characters')
    .refine((v) => v === '' || isHttpUrl(v), 'Enter a valid http(s) URL'),
});
