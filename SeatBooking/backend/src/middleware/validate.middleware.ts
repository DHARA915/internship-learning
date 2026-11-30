import type { RequestHandler } from 'express';
import type { ZodError, ZodType } from 'zod';
import AppError from '../utils/AppError.js';

const toError = (error: ZodError) =>
  new AppError(400, 'Validation failed', 'VALIDATION_ERROR', error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));

/** Validates req.body against a zod schema and replaces it with the parsed (trimmed/normalised) data. */
export const validateBody = (schema: ZodType): RequestHandler => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return next(toError(result.error));
  req.body = result.data;
  next();
};

/** Validates req.params (e.g. that :id is a UUID). Express 5 params are read-only, so nothing is replaced. */
export const validateParams = (schema: ZodType): RequestHandler => (req, _res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) return next(toError(result.error));
  next();
};

/** Validates req.query (e.g. ?venueId=). Express 5 req.query is a getter, so nothing is replaced. */
export const validateQuery = (schema: ZodType): RequestHandler => (req, _res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) return next(toError(result.error));
  next();
};

export default validateBody;