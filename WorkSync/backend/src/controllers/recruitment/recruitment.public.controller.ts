import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { publicOpeningService } from '../../services/recruitment/recruitment.public.service.js';
import type { PublicOpeningQuery } from '../../validators/recruitment/recruitment.public.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('This opening is no longer accepting applications. Reload the page to see the current ones.');
  return id;
};

/** HTTP layer for the public careers page (no session, no permission check). */
export const publicOpeningController = {
  /** Lists the open, published recruitments a visitor may apply to. */
  async list(_req: Request, res: Response) { res.json(await publicOpeningService.list(res.locals.query as PublicOpeningQuery)); },
  /** One opening's details. */
  async get(req: Request, res: Response) { res.json(await publicOpeningService.get(idParam(req))); },
  /** Submits an application (multipart: JSON `data` plus the resume file). */
  async apply(req: Request, res: Response) {
    const body = { data: (req.body as { data?: unknown } | undefined)?.data, file: req.file };
    res.status(HTTP_STATUS.CREATED).json(await publicOpeningService.apply(idParam(req), body));
  },
};
