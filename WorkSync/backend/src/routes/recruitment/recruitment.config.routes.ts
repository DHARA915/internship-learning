import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { recruitmentSourceController, rejectionReasonController, skillZoneController, stageTemplateController } from '../../controllers/recruitment/recruitment.config.controller.js';
import { lookupQuerySchema, stageTemplateQuerySchema } from '../../validators/recruitment/recruitment.config.validator.js';

type Controller = typeof recruitmentSourceController;
type Permissions = { view: string; create: string; edit: string; delete: string };

/** The four routes of one configuration list: the services check the same keys again and validate the body. */
function listRouter(controller: Controller, permissions: Permissions, querySchema: typeof lookupQuerySchema | typeof stageTemplateQuerySchema) {
  const router = Router();
  router.get('/', authorize(permissions.view), validateQuery(querySchema), controller.list);
  router.post('/', authorize(permissions.create), controller.create);
  router.put('/:id', authorize(permissions.edit), controller.update);
  router.delete('/:id', authorize(permissions.delete), controller.remove);
  return router;
}

/** /api/recruitment/sources, /rejection-reasons, /stage-templates (Configuration) and /skill-zones. */
export const recruitmentSourceRouter = listRouter(recruitmentSourceController, keys.recruitmentConfig, lookupQuerySchema);
export const rejectionReasonRouter = listRouter(rejectionReasonController, keys.recruitmentConfig, lookupQuerySchema);
export const stageTemplateRouter = listRouter(stageTemplateController, keys.recruitmentConfig, stageTemplateQuerySchema);
export const skillZoneRouter = listRouter(skillZoneController, keys.skillZone, lookupQuerySchema);
