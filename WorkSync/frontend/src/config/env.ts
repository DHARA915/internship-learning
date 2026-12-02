import { z } from 'zod';

const schema = z.object({
  VITE_API_BASE_URL: z.string().default('/api'),
  VITE_APP_NAME: z.string().default('WorkSync'),
});

/** Typed, validated environment variables (fails fast on bad config). */
export const env = schema.parse(import.meta.env);
