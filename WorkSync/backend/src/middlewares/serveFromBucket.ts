import type { NextFunction, Request, Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { isCloud, keyOf, readStored } from '../utils/storage.js';

/**
 * Cloud storage: serves '/uploads/…' files that aren't on disk from the private bucket. Runs after the sign-in and
 * permission checks and after express.static (which handles files still on disk), so access rules stay in one place.
 */
export async function serveFromBucket(req: Request, res: Response, next: NextFunction) {
  if (!isCloud() || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
  let key: string | null = null;
  try { key = keyOf(`/uploads${decodeURIComponent(req.path)}`); } catch { /* bad escape → not found */ }
  if (!key || key.split('/').some((segment) => segment.startsWith('.'))) return next();
  const file = await readStored(key);
  if (!file) return next();
  res.setHeader('Content-Type', file.contentType);
  if (file.length !== undefined) res.setHeader('Content-Length', String(file.length));
  if (file.etag) res.setHeader('ETag', file.etag);
  if (file.modified) res.setHeader('Last-Modified', file.modified.toUTCString());
  res.setHeader('Cache-Control', 'private, max-age=604800');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'");
  if (req.method === 'HEAD') { file.body.destroy(); return void res.end(); }
  await pipeline(file.body, res).catch(() => undefined);
}
