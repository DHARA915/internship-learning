import type { ErrorRequestHandler } from 'express';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';

/** The ONE place errors become HTTP responses. Must be registered last. */
const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // Malformed JSON body
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON body', code: 'BAD_REQUEST' });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message, code: err.code, ...(err.details ? { details: err.details } : {}) });
  }

  // Postgres unique violation (e.g. two people registering the same email at the same moment)
  if (err?.code === '23505') {
    return res.status(409).json({ message: 'This record already exists', code: 'CONFLICT' });
  }

  // Postgres foreign-key violation (safety net: something still references this record)
  if (err?.code === '23503') {
    return res.status(409).json({ message: 'This record is linked to other data', code: 'CONFLICT' });
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled error');
  res.status(500).json({ message: 'Something went wrong', code: 'INTERNAL_ERROR' });
};

export default errorHandler;