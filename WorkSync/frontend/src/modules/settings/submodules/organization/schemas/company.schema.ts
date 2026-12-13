import { z } from 'zod';

export const companySchema = z.object({
  name: z.string().trim().min(1, 'Company is required').max(100),
  address: z.string().trim().max(255),
  country: z.string().trim().max(100),
  state: z.string().trim().max(100),
  city: z.string().trim().max(100),
  zip: z.string().trim().max(20),
  is_hq: z.boolean(),
});
export type CompanyValues = z.infer<typeof companySchema>;
