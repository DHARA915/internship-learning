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

/** /api/recruitment/sources, /rejection-reasons (Configuration) and /skill-zones. */
export const recruitmentSourceRouter = listRouter(recruitmentSourceController, keys.recruitmentConfig, lookupQuerySchema);
export const rejectionReasonRouter = listRouter(rejectionReasonController, keys.recruitmentConfig, lookupQuerySchema);
export const skillZoneRouter = listRouter(skillZoneController, keys.skillZone, lookupQuerySchema);

/** /api/recruitment/stage-templates (Configuration): the four list routes, plus dragging the templates into a new order. `/reorder` must come before `/:id` or it would be read as an id. */
function stageTemplateRouterOf() {
  const router = Router();
  router.get('/', authorize(keys.recruitmentConfig.view), validateQuery(stageTemplateQuerySchema), stageTemplateController.list);
  router.post('/', authorize(keys.recruitmentConfig.create), stageTemplateController.create);
  router.put('/reorder', authorize(keys.recruitmentConfig.edit), stageTemplateController.reorder);
  router.put('/:id', authorize(keys.recruitmentConfig.edit), stageTemplateController.update);
  router.delete('/:id', authorize(keys.recruitmentConfig.delete), stageTemplateController.remove);
  return router;
}
export const stageTemplateRouter = stageTemplateRouterOf();
