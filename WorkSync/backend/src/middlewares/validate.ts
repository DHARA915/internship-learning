import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/** Validates and replaces req.body with the parsed value; ZodErrors are rendered by errorHandler (422). */
export const validate = (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
  req.body = schema.parse(req.body ?? {});
  next();
};

/** Validates the query string into res.locals.query (Express 5's req.query is read-only). */
export const validateQuery = (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
  res.locals.query = schema.parse(req.query ?? {});
  next();
};
