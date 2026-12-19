import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { milestoneController } from '../../controllers/project/project.milestone.controller.js';
import { milestoneQuerySchema } from '../../validators/project/project.milestone.validator.js';

/** /api/project/milestones: the service checks the same keys again (and the viewer's scope) and validates the body. */
export const milestoneRouter = Router();
milestoneRouter.get('/', authorize(keys.milestone.view), validateQuery(milestoneQuerySchema), milestoneController.list);
milestoneRouter.post('/', authorize(keys.milestone.create), milestoneController.create);
milestoneRouter.get('/:id', authorize(keys.milestone.view), milestoneController.get);
milestoneRouter.put('/:id', authorize(keys.milestone.edit), milestoneController.update);
milestoneRouter.get('/:id/usage', authorize(keys.milestone.delete), milestoneController.usage);
milestoneRouter.delete('/:id', authorize(keys.milestone.delete), milestoneController.remove);
