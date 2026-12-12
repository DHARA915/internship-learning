import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { openJobController } from '../../controllers/recruitment/recruitment.openJob.controller.js';
import { openJobQuerySchema } from '../../validators/recruitment/recruitment.openJob.validator.js';

/** /api/recruitment/open-jobs: the services check the same keys again and validate the body. */
export const openJobRouter = Router();
openJobRouter.get('/', authorize(keys.openJob.view), validateQuery(openJobQuerySchema), openJobController.list);
openJobRouter.post('/', authorize(keys.openJob.create), openJobController.create);
openJobRouter.get('/:id', authorize(keys.openJob.view), openJobController.get);
openJobRouter.put('/:id', authorize(keys.openJob.edit), openJobController.update);
openJobRouter.put('/:id/publish', authorize(keys.openJob.publish), openJobController.setPublished);
openJobRouter.delete('/:id', authorize(keys.openJob.delete), openJobController.remove);
