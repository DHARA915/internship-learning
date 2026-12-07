import { deleteStored } from './storage.js';

/** Deletes '/uploads/…' files from disk and the bucket (never anything outside the uploads folder). Fire-and-forget. */
export function removeUpload(url: string | null | undefined) {
  if (!url?.startsWith('/uploads/')) return;
  void deleteStored(url);
}

/** Drops a file that was just uploaded but isn't used (a rejected form). Takes the multer file. */
export function discardUpload(file?: { path: string } | null) {
  if (file) void deleteStored(file.path);
}
