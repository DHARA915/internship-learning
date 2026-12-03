import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** backend/uploads — served at /uploads (signed-in users only). */
export const UPLOAD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
export const EMPLOYEE_PHOTO_DIR = path.join(UPLOAD_ROOT, 'employees');
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
/** Allowed photo types → file extension. SVG is excluded on purpose (it can carry scripts). */
export const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
export const CONTRACT_DOC_DIR = path.join(UPLOAD_ROOT, 'contracts');
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
/** Contract documents: PDF or image. */
export const DOCUMENT_TYPES: Record<string, string> = { 'application/pdf': '.pdf', ...PHOTO_TYPES };
export const EMPLOYEE_DOC_DIR = path.join(UPLOAD_ROOT, 'employee-documents');
