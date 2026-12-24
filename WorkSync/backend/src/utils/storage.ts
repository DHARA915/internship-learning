import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { STAGING_ROOT, UPLOAD_ROOT } from '../config/uploads.js';

/**
 * File storage. Uploads are checked and staged on disk (backend/uploads); with STORAGE_DRIVER=s3 they are then moved to a
 * private bucket under the same relative path ("employees/<id>.jpg"), so the '/uploads/…' URLs in the database never change.
 * Files that are still on disk keep working, so switching drivers (or migrating later) never breaks anything.
 */
export const isCloud = () => env.STORAGE_DRIVER === 's3';

let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({
  region: env.S3_REGION, endpoint: env.S3_ENDPOINT, forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
  // The SDK adds checksum headers of its own that some S3-compatible services (Backblaze B2, Cloudflare R2) have refused, and then no file is saved: send them only when a call needs them.
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
}));

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.doc': 'application/msword', '.xls': 'application/vnd.ms-excel', '.txt': 'text/plain; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
export const contentTypeOf = (name: string) => TYPES[path.extname(name).toLowerCase()] ?? 'application/octet-stream';

/** '/uploads/employees/a.jpg' (or an absolute path under UPLOAD_ROOT) → 'employees/a.jpg'; null when outside the uploads folder. */
export function keyOf(urlOrPath: string): string | null {
  const inside = (root: string) => { const row = path.relative(root, urlOrPath); return row && !row.startsWith('..') && !path.isAbsolute(row) ? row : null; };
  const rel = urlOrPath.startsWith('/uploads/') ? urlOrPath.slice('/uploads/'.length) : (inside(STAGING_ROOT) ?? path.relative(UPLOAD_ROOT, urlOrPath));
  const key = rel.split(path.sep).join('/');
  return !key || key.startsWith('..') || key.includes('/../') || path.isAbsolute(key) ? null : key;
}
const localPath = (key: string) => path.join(UPLOAD_ROOT, ...key.split('/'));

/** Moves a staged (already validated) upload into the bucket and removes the local copy. No-op on the local driver. */
export async function storeFile(file: string): Promise<void> {
  if (!isCloud()) return;
  const key = keyOf(file);
  if (!key) throw new Error('File is outside the uploads folder');
  await s3().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: fs.readFileSync(file), ContentType: contentTypeOf(key) }));
  fs.rmSync(file, { force: true });
}

/** Deletes a file by its '/uploads/…' URL (disk and bucket). Never throws: a failed delete only leaves an orphan. */
export async function deleteStored(url: string | null | undefined): Promise<void> {
  const key = url ? keyOf(url) : null;
  if (!key) return;
  // A staged upload is deleted by its own path; an '/uploads/…' URL by its place in the uploads folder.
  fs.rmSync(url!.startsWith('/uploads/') ? localPath(key) : url!, { force: true });
  if (isCloud()) await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key })).catch((err: unknown) => logger.warn({ err, key }, 'Could not delete a file from the bucket (it stays there as an orphan)'));
}

/** Copies one stored file to a new URL (a duplicate / approved copy), wherever the source lives. */
export async function copyStored(srcUrl: string, dstUrl: string): Promise<boolean> {
  const src = keyOf(srcUrl), dst = keyOf(dstUrl);
  if (!src || !dst) return false;
  if (fs.existsSync(localPath(src))) {
    fs.mkdirSync(path.dirname(localPath(dst)), { recursive: true });
    fs.copyFileSync(localPath(src), localPath(dst));
    await storeFile(localPath(dst));
    return true;
  }
  if (!isCloud()) return false;
  try {
    await s3().send(new CopyObjectCommand({ Bucket: env.S3_BUCKET, Key: dst, CopySource: encodeURI(`${env.S3_BUCKET}/${src}`), ContentType: contentTypeOf(dst), MetadataDirective: 'REPLACE' }));
    return true;
  } catch { return false; }
}

export interface StoredObject { body: Readable; contentType: string; length?: number; etag?: string; modified?: Date }

/** Reads a file from the bucket, or null when it isn't there. */
export async function readStored(key: string): Promise<StoredObject | null> {
  if (!isCloud()) return null;
  try {
    const getObjectCommandOutput = await s3().send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    return { body: getObjectCommandOutput.Body as Readable, contentType: getObjectCommandOutput.ContentType && getObjectCommandOutput.ContentType !== 'binary/octet-stream' ? getObjectCommandOutput.ContentType : contentTypeOf(key), length: getObjectCommandOutput.ContentLength, etag: getObjectCommandOutput.ETag, modified: getObjectCommandOutput.LastModified };
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === 'NoSuchKey' || name === 'NotFound') return null;
    throw err;
  }
}

/** True when the bucket already has the file (used by the migration script). */
export async function existsInBucket(key: string): Promise<boolean> {
  try { await s3().send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key })); return true; } catch { return false; }
}
export const putKey = (key: string, body: Buffer) =>
  s3().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentTypeOf(key) }));
