import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { recruitmentSourceService, rejectionReasonService, skillZoneService, stageTemplateService } from '../../services/recruitment/recruitment.config.service.js';
import type { LookupQuery, StageTemplateQuery } from '../../validators/recruitment/recruitment.config.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

interface LookupService {
  list: (access: Awaited<ReturnType<typeof loadAccess>>, query: LookupQuery & StageTemplateQuery) => Promise<unknown>;
  create: (who: Awaited<ReturnType<typeof actor>>, body: unknown) => Promise<unknown>;
  update: (who: Awaited<ReturnType<typeof actor>>, id: number, body: unknown) => Promise<unknown>;
  remove: (who: Awaited<ReturnType<typeof actor>>, id: number) => Promise<unknown>;
}

/** The HTTP layer of one configuration list; `what` names the row in a 404 ("Source not found"). */
const controllerOf = (service: LookupService, what: string) => ({
  async list(req: Request, res: Response) { res.json({ data: await service.list(await loadAccess(req), res.locals.query as LookupQuery & StageTemplateQuery) }); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await service.update(await actor(req), idParam(req, what), req.body)); },
  async remove(req: Request, res: Response) { res.json(await service.remove(await actor(req), idParam(req, what))); },
});

/** HTTP layer for Recruitment → Configuration (sources, rejection reasons, stage templates) and Skill Zone. */
export const recruitmentSourceController = controllerOf(recruitmentSourceService as LookupService, 'Source');
export const rejectionReasonController = controllerOf(rejectionReasonService as LookupService, 'Rejection reason');
export const skillZoneController = controllerOf(skillZoneService as LookupService, 'Skill zone');
export const stageTemplateController = controllerOf(stageTemplateService as unknown as LookupService, 'Stage');
