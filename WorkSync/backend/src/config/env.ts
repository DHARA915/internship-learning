import 'dotenv/config';
import { z } from 'zod';

const DEV_SECRET = 'dev-only-insecure-secret-change-me-0123456789abcdef';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgres://worksync:worksync@localhost:5432/worksync'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default('info'),
  // The proxies in front of the server, so the limits and the audit log see the visitor's own address: how many there are, or their addresses (comma-separated,
  // also "loopback, linklocal, uniquelocal"). Empty = none. Never more than there are: a visitor could then write any address they like.
  TRUST_PROXY: z.string().trim().optional().transform((value) => (value ? (/^\d+$/.test(value) ? Number(value) : value) : undefined)),
  // Auth: sign session tokens with a long random secret (>= 32 chars). Never commit a real one.
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').default(DEV_SECRET),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(24),
  AUTH_COOKIE_NAME: z.string().default('ws_session'),
  // The company's IANA time zone (e.g. Asia/Kolkata). Attendance days, shift times and "late" are judged in it; punches are stored in UTC.
  // Unset = the server's own time zone.
  COMPANY_TIMEZONE: z.string().optional().refine((zone) => {
    if (!zone) return true;
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
  }, 'COMPANY_TIMEZONE must be an IANA time zone such as Asia/Kolkata'),
  // File storage: 'local' keeps uploads in backend/uploads; 's3' keeps them in a private S3-compatible bucket
  // (Backblaze B2, Cloudflare R2, AWS S3...). Secrets live in .env only.
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
}).superRefine((environment, ctx) => {
  if (environment.STORAGE_DRIVER !== 's3') return;
  for (const variableName of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
    if (!environment[variableName]) ctx.addIssue({ code: 'custom', path: [variableName], message: `${variableName} is required when STORAGE_DRIVER=s3` });
  }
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
