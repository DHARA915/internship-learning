import fs from 'node:fs';
import path from 'node:path';
import { UPLOAD_ROOT } from '../config/uploads.js';

/** Deletes '/uploads/…' files (never anything outside UPLOAD_ROOT). Fire-and-forget. */
export function removeUpload(url: string | null | undefined) {
  if (!url?.startsWith('/uploads/')) return;
  const file = path.resolve(UPLOAD_ROOT, url.slice('/uploads/'.length));
  if (file.startsWith(UPLOAD_ROOT + path.sep)) fs.rm(file, { force: true }, () => {});
}
