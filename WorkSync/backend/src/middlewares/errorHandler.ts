import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';
import { HTTP_STATUS } from '../constants/http.js';

/** Single place that turns thrown errors into JSON responses: { message, errors? }. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message, errors: err.errors });
  }
  if (err instanceof ZodError) {
    const errors = Object.fromEntries(err.issues.map((i) => [i.path.join('.'), i.message]));
    return res.status(HTTP_STATUS.UNPROCESSABLE).json({ message: 'Please correct the highlighted fields', errors });
  }
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({ message: 'Invalid JSON body' });
  }
  logger.error({ err }, 'Unhandled error');
  return res.status(HTTP_STATUS.INTERNAL).json({ message: 'Something went wrong. Please try again.' });
}
