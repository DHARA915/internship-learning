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
  /** Lists policies visible to the viewer (HR sees drafts too). */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as PolicyQuery) });
  },
  /** Fetches one policy with its attachments (and audience, for HR). */
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  /** Creates a policy and its audience. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body));
  },
  /** Edits a policy's title, body and audience. */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), req.body));
  },
  /** Publishes or unpublishes a policy. */
  async publish(req: Request, res: Response) {
    res.json(await service.setPublished(await actor(req), idParam(req), (req.body as { is_published: boolean }).is_published));
  },
  /** Deletes a policy. */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), idParam(req)));
  },
  /** What deleting this policy would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), idParam(req)));
  },
  /** Adds files to a policy. */
  async addAttachments(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.addAttachments(await actor(req), idParam(req), req.files as Express.Multer.File[]));
  },
  /** Removes one attachment from a policy. */
  async removeAttachment(req: Request, res: Response) {
    res.json(await service.removeAttachment(await actor(req), idParam(req), idParam(req, 'attachmentId')));
  },
  /** Previews how many (and which) active employees a chosen audience would reach. */
  async previewAudience(req: Request, res: Response) {
    res.json(await service.previewAudience(await loadAccess(req), req.body as AudienceInput));
  },
};
