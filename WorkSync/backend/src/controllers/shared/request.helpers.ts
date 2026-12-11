import type { Request } from 'express';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';

/** The `:id` (or another named parameter) of the URL, or a 404 naming what was not found. */
export const idParam = (req: Request, what: string, param = 'id') => {
  const id = Number(req.params[param]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound(`${what} not found`);
  return id;
};

/** Who is acting: the signed-in user, what they may do, and where from (for the audit log). */
export const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
