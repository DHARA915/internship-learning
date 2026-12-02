import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** backend/uploads — served at /uploads (signed-in users only). */
export const UPLOAD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
export const EMPLOYEE_PHOTO_DIR = path.join(UPLOAD_ROOT, 'employees');
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
/** Allowed photo types → file extension. SVG is excluded on purpose (it can carry scripts). */
export const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
