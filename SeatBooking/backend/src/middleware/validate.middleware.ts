import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import AppError from '../utils/AppError.js';

/** Validates req.body against a zod schema and replaces it with the parsed (trimmed/normalised) data. */
export const validateBody = (schema: ZodType): RequestHandler => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError(400, 'Validation failed', 'VALIDATION_ERROR', details));
  }
  req.body = result.data;
  next();
};

export default validateBody;
