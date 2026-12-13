import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** backend/uploads — served at /uploads (signed-in users only). */
export const UPLOAD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
/** Cloud storage (STORAGE_DRIVER=s3): uploads wait here, in the OS temp folder, only while they are checked and sent to the bucket. */
export const STAGING_ROOT = path.join(os.tmpdir(), 'worksync-uploads');
export const EMPLOYEE_PHOTO_DIR = path.join(UPLOAD_ROOT, 'employees');
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
/** Allowed photo types → file extension. SVG is excluded on purpose (it can carry scripts). */
export const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
export const CONTRACT_DOC_DIR = path.join(UPLOAD_ROOT, 'contracts');
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
/** Contract documents: PDF or image. */
export const DOCUMENT_TYPES: Record<string, string> = { 'application/pdf': '.pdf', ...PHOTO_TYPES };
export const EMPLOYEE_DOC_DIR = path.join(UPLOAD_ROOT, 'employee-documents');
export const POLICY_DOC_DIR = path.join(UPLOAD_ROOT, 'policies');
export const DISCIPLINARY_DOC_DIR = path.join(UPLOAD_ROOT, 'disciplinary-actions');
export const POLICY_FILE_MAX_BYTES = 5 * 1024 * 1024;
/** Files attached to one policy, at most. */
export const POLICY_MAX_FILES = 5;
/** Policy attachments: PDF, Word, Excel, PNG or JPG. */
export const POLICY_FILE_TYPES: Record<string, string> = {
  'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png',
  'application/msword': '.doc', 'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
};
/** Photos of an asset when it is handed over and when it is returned (JPG, PNG or WebP, like employee photos). */
export const ASSET_IMAGE_DIR = path.join(UPLOAD_ROOT, 'asset-images');
export const LEAVE_REQUEST_DIR = path.join(UPLOAD_ROOT, 'leave-requests');
export const DOCUMENT_REQUEST_DIR = path.join(UPLOAD_ROOT, 'document-requests');
/** Document request uploads: the policy types plus plain text (each request may narrow the format and size). */
export const DOCUMENT_REQUEST_TYPES: Record<string, string> = { ...POLICY_FILE_TYPES, 'text/plain': '.txt' };
export const CANDIDATE_RESUME_DIR = path.join(UPLOAD_ROOT, 'candidate-resumes');
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
/** Résumés: PDF or Word. */
export const RESUME_TYPES: Record<string, string> = {
  'application/pdf': '.pdf', 'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
