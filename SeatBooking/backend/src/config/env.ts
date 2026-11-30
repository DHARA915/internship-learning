import dotenv from 'dotenv';
import { z } from 'zod';

// Vitest sets NODE_ENV=test -> loads .env.test
dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env', quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string(),
  // Optional. Empty = no Redis: rate limits are kept in memory (fine for local dev on one machine).
  REDIS_URL: z.string().trim().optional().transform((v) => v || undefined),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  SEAT_HOLD_TTL_SECONDS: z.coerce.number().positive().default(300),
  // how many seats one user may hold (and later book) per event
  MAX_SEATS_PER_USER: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX: z.coerce.number().default(100),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().default(5),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid or missing environment variables:\n${problems}\n\nCopy .env.example to .env (in the backend folder) and fill it in.`);
  process.exit(1);
}

export const env = parsed.data;
