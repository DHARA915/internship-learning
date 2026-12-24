import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { deleteStored, isCloud, storeFile } from '../utils/storage.js';
import {
  STAGING_ROOT, ASSET_IMAGE_DIR, DISCIPLINARY_DOC_DIR, LEAVE_REQUEST_DIR, DOCUMENT_REQUEST_DIR, DOCUMENT_REQUEST_TYPES, POLICY_DOC_DIR, POLICY_FILE_MAX_BYTES, POLICY_FILE_TYPES, POLICY_MAX_FILES, CONTRACT_DOC_DIR, DOCUMENT_MAX_BYTES, DOCUMENT_TYPES, EMPLOYEE_DOC_DIR, EMPLOYEE_PHOTO_DIR, PHOTO_MAX_BYTES, PHOTO_TYPES, CANDIDATE_RESUME_DIR, RESUME_MAX_BYTES, RESUME_TYPES,
} from '../config/uploads.js';

/** Where a new upload lands: the uploads folder, or (cloud storage) a temp folder that never holds files for long. */
const stageDir = (dir: string) => (isCloud() ? path.join(STAGING_ROOT, path.basename(dir)) : dir);
const destination = (dir: string) => (_req: Request, _file: Express.Multer.File, callback: (error: Error | null, currentDestination: string) => void) => {
  const directory = stageDir(dir);
  fs.mkdir(directory, { recursive: true }, (err) => callback(err, directory));
};

const STORE_FAILED = 'The file could not be saved. Please try again';
/** The person is only told that it failed; why (a wrong key, bucket name or region) goes to the server log for whoever runs it. */
const logStoreFailure = (error: unknown) => logger.error({ err: error }, 'A file could not be saved in the storage bucket. Check STORAGE_DRIVER and the S3_* settings (npm run storage:check)');

/** Checks the file's first bytes really match its type (the browser-sent type can be faked). */
function matchesType(file: string, mime: string): boolean {
  const fileDescriptor = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(12);
  const bytesRead = fs.readSync(fileDescriptor, buffer, 0, 12, 0);
  fs.closeSync(fileDescriptor);
  // Plain text has no signature: accept a non-empty file without NUL bytes at the start.
  if (mime === 'text/plain') return bytesRead > 0 && !buffer.subarray(0, bytesRead).includes(0);
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (mime === 'application/pdf') return buffer.toString('ascii', 0, 5) === '%PDF-';
  // .doc / .xls are OLE compound files; .docx / .xlsx are ZIP archives.
  if (mime === 'application/msword' || mime === 'application/vnd.ms-excel') return buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  if (mime.startsWith('application/vnd.openxmlformats-officedocument.')) return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  return false;
}

interface UploadOptions {
  field: string; dir: string; types: Record<string, string>; maxBytes: number; invalid: string; tooBig: string; missing: string;
  /** Text fields allowed next to the file (default none). */
  fields?: number;
  /** Largest text field in bytes (default 1 KB). */
  fieldSize?: number;
  /** The file may be left out (a form that only sometimes carries one). */
  optional?: boolean;
}

/** Single-file upload: random file name, allowed types only, size limit, content check. */
function singleUpload(uploadOptions: UploadOptions): RequestHandler {
  const fail = (msg: string) => AppError.unprocessable(msg, { [uploadOptions.field]: msg });
  const handler = multer({
    storage: multer.diskStorage({
      destination: destination(uploadOptions.dir),
      filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${uploadOptions.types[file.mimetype] ?? ''}`),
    }),
    limits: { fileSize: uploadOptions.maxBytes, files: 1, fields: uploadOptions.fields ?? 0, fieldSize: uploadOptions.fieldSize ?? 1024 },
    fileFilter: (_req, file, fileFilterCallback) => (uploadOptions.types[file.mimetype] ? fileFilterCallback(null, true) : fileFilterCallback(fail(uploadOptions.invalid))),
  }).single(uploadOptions.field);

  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) return next(fail(err.code === 'LIMIT_FILE_SIZE' ? uploadOptions.tooBig : 'Invalid upload'));
      if (err) return next(err);
      if (!req.file) return uploadOptions.optional ? next() : next(fail(uploadOptions.missing));
      const file = req.file.path;
      if (!matchesType(file, req.file.mimetype)) {
        fs.rmSync(file, { force: true });
        return next(fail(uploadOptions.invalid));
      }
      // Valid: move it to cloud storage (a no-op on the local driver).
      storeFile(file).then(() => next(), (error: unknown) => { logStoreFailure(error); fs.rmSync(file, { force: true }); next(AppError.unprocessable(STORE_FAILED, { [uploadOptions.field]: STORE_FAILED })); });
    });
  };
}

export const uploadPhoto = singleUpload({
  field: 'photo', dir: EMPLOYEE_PHOTO_DIR, types: PHOTO_TYPES, maxBytes: PHOTO_MAX_BYTES,
  invalid: 'Upload a JPG, PNG or WebP image', tooBig: 'Photo must be 5 MB or smaller', missing: 'Choose a photo to upload',
});

export const uploadContractDocument = singleUpload({
  field: 'document', dir: CONTRACT_DOC_DIR, types: DOCUMENT_TYPES, maxBytes: DOCUMENT_MAX_BYTES,
  invalid: 'Upload a PDF, JPG, PNG or WebP file', tooBig: 'Document must be 10 MB or smaller', missing: 'Choose a file to upload',
});

export const uploadEmployeeDocument = singleUpload({
  field: 'document', dir: EMPLOYEE_DOC_DIR, types: DOCUMENT_TYPES, maxBytes: DOCUMENT_MAX_BYTES, fields: 1,
  invalid: 'Upload a PDF, JPG, PNG or WebP file', tooBig: 'Document must be 10 MB or smaller', missing: 'Choose a file to upload',
});

/** Several files in one field (all checked like a single upload); stops at the first bad file and removes them all. */
function multiUpload(options: Omit<UploadOptions, 'fields'> & { maxFiles: number; tooMany: string }): RequestHandler {
  const fail = (msg: string) => AppError.unprocessable(msg, { [options.field]: msg });
  const handler = multer({
    storage: multer.diskStorage({
      destination: destination(options.dir),
      filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${options.types[file.mimetype] ?? ''}`),
    }),
    limits: { fileSize: options.maxBytes, files: options.maxFiles, fields: 0 },
    fileFilter: (_req, file, fileFilterCallback) => (options.types[file.mimetype] ? fileFilterCallback(null, true) : fileFilterCallback(fail(options.invalid))),
  }).array(options.field, options.maxFiles);

  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (err: unknown) => {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const drop = () => files.forEach((file) => fs.rmSync(file.path, { force: true }));
      if (err instanceof multer.MulterError) {
        drop();
        const msg = err.code === 'LIMIT_FILE_SIZE' ? options.tooBig : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? options.tooMany : 'Invalid upload';
        return next(fail(msg));
      }
      if (err) { drop(); return next(err); }
      if (!files.length) return next(fail(options.missing));
      if (files.some((file) => !matchesType(file.path, file.mimetype))) { drop(); return next(fail(options.invalid)); }
      Promise.all(files.map((file) => storeFile(file.path))).then(() => next(), (error: unknown) => {
        logStoreFailure(error);
        files.forEach((file) => void deleteStored(file.path));
        next(AppError.unprocessable(STORE_FAILED, { [options.field]: STORE_FAILED }));
      });
    });
  };
}

export const uploadPolicyFiles = multiUpload({
  field: 'files', dir: POLICY_DOC_DIR, types: POLICY_FILE_TYPES, maxBytes: POLICY_FILE_MAX_BYTES, maxFiles: POLICY_MAX_FILES,
  invalid: 'Upload PDF, Word, Excel, PNG or JPG files', tooBig: 'Each file must be 5 MB or smaller',
  tooMany: `Attach at most ${POLICY_MAX_FILES} files`, missing: 'Choose a file to upload',
});

/** Disciplinary Actions form: a `data` JSON field and an optional `attachment` file. */
export const uploadDisciplinaryForm = singleUpload({
  field: 'attachment', dir: DISCIPLINARY_DOC_DIR, types: POLICY_FILE_TYPES, maxBytes: POLICY_FILE_MAX_BYTES, fields: 1, fieldSize: 32 * 1024, optional: true,
  invalid: 'Upload a PDF, Word, Excel, PNG or JPG file', tooBig: 'File must be 5 MB or smaller', missing: 'Choose a file to upload',
});

/** Leave request form: a `data` JSON field and an optional `attachment` file (the leave type may require it, the service checks). */
export const uploadLeaveRequestForm = singleUpload({
  field: 'attachment', dir: LEAVE_REQUEST_DIR, types: POLICY_FILE_TYPES, maxBytes: POLICY_FILE_MAX_BYTES, fields: 1, fieldSize: 32 * 1024, optional: true,
  invalid: 'Upload a PDF, Word, Excel, PNG or JPG file', tooBig: 'File must be 5 MB or smaller', missing: 'Choose a file to upload',
});

/** Document request upload: an optional `file` (an edit may change only the dates) plus issue / expiry dates and version. */
export const uploadDocumentRequestFile = singleUpload({
  field: 'file', dir: DOCUMENT_REQUEST_DIR, types: DOCUMENT_REQUEST_TYPES, maxBytes: DOCUMENT_MAX_BYTES, fields: 3, optional: true,
  invalid: 'Upload a PDF, TXT, Word, Excel, PNG or JPG file', tooBig: 'File must be 10 MB or smaller', missing: 'Choose a file to upload',
});

/** Asset hand-over and return forms: a `data` JSON field and an optional `image` (JPG, PNG or WebP). */
export const uploadAssetImage = singleUpload({
  field: 'image', dir: ASSET_IMAGE_DIR, types: PHOTO_TYPES, maxBytes: PHOTO_MAX_BYTES, fields: 1, fieldSize: 32 * 1024, optional: true,
  invalid: 'Upload a JPG, PNG or WebP image', tooBig: 'Image must be 5 MB or smaller', missing: 'Choose an image to upload',
});

/** Candidate form: a `data` JSON field and a resume (required on create; an edit may keep the one already on file, so the file itself is optional here and the service checks). */
export const uploadCandidateForm = singleUpload({
  field: 'resume', dir: CANDIDATE_RESUME_DIR, types: RESUME_TYPES, maxBytes: RESUME_MAX_BYTES, fields: 1, fieldSize: 32 * 1024, optional: true,
  invalid: 'Upload a PDF or Word file', tooBig: 'Resume must be 5 MB or smaller', missing: 'Attach the resume',
});
