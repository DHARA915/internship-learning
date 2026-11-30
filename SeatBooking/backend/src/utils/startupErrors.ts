/**
 * Turns connection errors into a readable message with a hint.
 * Needed because on Windows `localhost` resolves to both ::1 and 127.0.0.1, so a refused
 * connection arrives as an AggregateError with an EMPTY message.
 */
interface ErrLike { message?: string; code?: string; address?: string; port?: number; errors?: unknown[] }

const HINTS: Record<string, string> = {
  ECONNREFUSED: 'Nothing is listening there. Is the service running? (Windows: Services app -> postgresql-x64-<version> -> Start)',
  ENOTFOUND: 'Host name not found. Check the host in DATABASE_URL / REDIS_URL.',
  ETIMEDOUT: 'Connection timed out. Check the host and port, and any firewall.',
  '28P01': 'Wrong PostgreSQL user or password. Fix the user:password part of DATABASE_URL in .env.',
  '3D000': 'The database does not exist yet. Run:  npm run db:setup',
  '42P01': 'Tables are missing. Run:  npm run db:setup',
};

export function describeError(error: unknown): string {
  const e = (error ?? {}) as ErrLike;
  const inner = Array.isArray(e.errors) && e.errors.length ? (e.errors[0] as ErrLike) : e;
  const code = inner.code ?? e.code;
  const message0 = e.message || inner.message || '';
  // the address is only added when the message does not already show it
  const where = inner.address && !message0.includes(inner.address) ? ` (${inner.address}:${inner.port})` : '';
  const message = message0 || code || String(error);
  const hint = code && HINTS[code] ? `\n  Hint: ${HINTS[code]}` : '';
  return `${message}${where}${hint}`;
}
