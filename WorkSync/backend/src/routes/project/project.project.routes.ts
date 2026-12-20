import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { projectController } from '../../controllers/project/project.project.controller.js';
import { projectQuerySchema } from '../../validators/project/project.project.validator.js';

/** /api/project/projects: the service checks the same keys again (and the viewer's scope) and validates the body. */
export const projectRouter = Router();
projectRouter.get('/', authorize(keys.project.view), validateQuery(projectQuerySchema), projectController.list);
projectRouter.get('/member-candidates', authorize(keys.project.view), projectController.memberCandidates);
projectRouter.post('/', authorize(keys.project.create), projectController.create);
projectRouter.get('/:id', authorize(keys.project.view), projectController.get);
projectRouter.put('/:id', authorize(keys.project.edit), projectController.update);
projectRouter.get('/:id/usage', authorize(keys.project.delete), projectController.usage);
projectRouter.delete('/:id', authorize(keys.project.delete), projectController.remove);
