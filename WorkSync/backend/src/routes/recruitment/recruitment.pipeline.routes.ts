import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { pipelineController } from '../../controllers/recruitment/recruitment.pipeline.controller.js';

/** /api/recruitment/pipeline: the service checks the same keys again and applies the "own" scope (the stages a reporting manager manages). */
export const pipelineRouter = Router();
pipelineRouter.get('/', authorize(keys.recruitmentPipeline.view), pipelineController.recruitments);
// Before '/:recruitmentId' so it is not read as an id.
pipelineRouter.get('/rejection-reasons', authorize(keys.recruitmentPipeline.edit), pipelineController.rejectionReasons);
pipelineRouter.get('/:recruitmentId', authorize(keys.recruitmentPipeline.view), pipelineController.board);
pipelineRouter.put('/candidates/:id/withdraw', authorize(keys.recruitmentPipeline.edit), pipelineController.withdrawCandidate);
pipelineRouter.put('/candidates/:id/reject', authorize(keys.recruitmentPipeline.edit), pipelineController.rejectCandidate);
pipelineRouter.put('/candidates/:id/stage', authorize(keys.recruitmentPipeline.edit), pipelineController.moveCandidate);
