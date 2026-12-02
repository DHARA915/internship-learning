import 'dotenv/config';
import { z } from 'zod';

const DEV_SECRET = 'dev-only-insecure-secret-change-me-0123456789abcdef';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgres://worksync:worksync@localhost:5432/worksync'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default('info'),
  // Auth: sign session tokens with a long random secret (>= 32 chars). Never commit a real one.
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').default(DEV_SECRET),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(24),
  AUTH_COOKIE_NAME: z.string().default('ws_session'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment variables:', z.treeifyError(parsed.error));
  process.exit(1);
}

/** Typed, validated environment (fails fast on bad config). */
export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

if (isProd && env.JWT_SECRET === DEV_SECRET) {
  // eslint-disable-next-line no-console
  console.error('JWT_SECRET must be set to a private random value in production.');
  process.exit(1);
}
