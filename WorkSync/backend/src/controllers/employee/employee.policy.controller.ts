import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { policyService as service } from '../../services/employee/employee.policy.service.js';
import type { AudienceInput, PolicyQuery } from '../../validators/employee/employee.policy.validator.js';

const idParam = (req: Request, name = 'id') => {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Policy not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/policies. */
export const policyController = {
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as PolicyQuery) });
  },
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body));
  },
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), req.body));
  },
  async publish(req: Request, res: Response) {
    res.json(await service.setPublished(await actor(req), idParam(req), (req.body as { is_published: boolean }).is_published));
  },
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), idParam(req)));
  },
  async addAttachments(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.addAttachments(await actor(req), idParam(req), req.files as Express.Multer.File[]));
  },
  async removeAttachment(req: Request, res: Response) {
    res.json(await service.removeAttachment(await actor(req), idParam(req), idParam(req, 'attachmentId')));
  },
  async previewAudience(req: Request, res: Response) {
    res.json(await service.previewAudience(await loadAccess(req), req.body as AudienceInput));
  },
};
