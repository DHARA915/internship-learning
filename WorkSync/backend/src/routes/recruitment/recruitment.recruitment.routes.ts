import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { recruitmentController } from '../../controllers/recruitment/recruitment.recruitment.controller.js';
import { recruitmentQuerySchema } from '../../validators/recruitment/recruitment.recruitment.validator.js';

/** /api/recruitment/recruitments: the services check the same keys again and validate the body. Stages are part of editing a recruitment, so they share its keys. */
export const recruitmentRouter = Router();
recruitmentRouter.get('/', authorize(keys.recruitment.view), validateQuery(recruitmentQuerySchema), recruitmentController.list);
recruitmentRouter.post('/', authorize(keys.recruitment.create), recruitmentController.create);
recruitmentRouter.get('/form-options', authorize(keys.recruitment.create), recruitmentController.formOptions);
recruitmentRouter.get('/stage-manager-candidates', authorize(keys.recruitment.edit), recruitmentController.stageManagerCandidates);
recruitmentRouter.get('/:id', authorize(keys.recruitment.view), recruitmentController.get);
recruitmentRouter.put('/:id', authorize(keys.recruitment.edit), recruitmentController.update);
recruitmentRouter.get('/:id/usage', authorize(keys.recruitment.delete), recruitmentController.usage);
recruitmentRouter.delete('/:id', authorize(keys.recruitment.delete), recruitmentController.remove);

recruitmentRouter.get('/:id/stages', authorize(keys.recruitment.view), recruitmentController.listStages);
recruitmentRouter.post('/:id/stages', authorize(keys.recruitment.edit), recruitmentController.createStage);
recruitmentRouter.put('/:id/stages/reorder', authorize(keys.recruitment.edit), recruitmentController.reorderStages);
recruitmentRouter.put('/stages/:stageId', authorize(keys.recruitment.edit), recruitmentController.updateStage);
recruitmentRouter.get('/stages/:stageId/usage', authorize(keys.recruitment.edit), recruitmentController.stageUsage);
recruitmentRouter.delete('/stages/:stageId', authorize(keys.recruitment.edit), recruitmentController.removeStage);
