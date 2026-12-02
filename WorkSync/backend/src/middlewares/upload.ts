import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { EMPLOYEE_PHOTO_DIR, PHOTO_MAX_BYTES, PHOTO_TYPES } from '../config/uploads.js';

fs.mkdirSync(EMPLOYEE_PHOTO_DIR, { recursive: true });

const INVALID = 'Upload a JPG, PNG or WebP image';

/** Single "photo" field: random file name, allowed types only, max 5 MB. */
const photoUpload = multer({
  storage: multer.diskStorage({
    destination: EMPLOYEE_PHOTO_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${PHOTO_TYPES[file.mimetype] ?? ''}`),
  }),
  limits: { fileSize: PHOTO_MAX_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => (PHOTO_TYPES[file.mimetype] ? cb(null, true) : cb(AppError.unprocessable(INVALID, { photo: INVALID }))),
}).single('photo');

/** Checks the file's first bytes really are a JPEG / PNG / WebP (the browser-sent type can be faked). */
function looksLikeImage(file: string, mime: string): boolean {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(12);
  fs.readSync(fd, b, 0, 12, 0);
  fs.closeSync(fd);
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === 'image/png') return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/webp') return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

export function uploadPhoto(req: Request, res: Response, next: NextFunction) {
  photoUpload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 5 MB or smaller' : 'Invalid upload';
      return next(AppError.unprocessable(msg, { photo: msg }));
    }
    if (err) return next(err);
    if (!req.file) return next(AppError.unprocessable('Choose a photo to upload', { photo: 'Choose a photo to upload' }));
    if (!looksLikeImage(req.file.path, req.file.mimetype)) {
      fs.rmSync(req.file.path, { force: true });
      return next(AppError.unprocessable(INVALID, { photo: INVALID }));
    }
    return next();
  });
}
