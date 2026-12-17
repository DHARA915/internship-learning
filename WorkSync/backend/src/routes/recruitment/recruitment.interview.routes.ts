import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { interviewController } from '../../controllers/recruitment/recruitment.interview.controller.js';
import { interviewQuerySchema } from '../../validators/recruitment/recruitment.interview.validator.js';

/** /api/recruitment/interviews: the service checks the same keys again, applies the "own" scope (the viewer's own panel) and validates the body. */
export const interviewRouter = Router();
interviewRouter.get('/', authorize(keys.interview.view), validateQuery(interviewQuerySchema), interviewController.list);
interviewRouter.post('/', authorize(keys.interview.create), interviewController.create);
interviewRouter.get('/availability', authorize(keys.interview.create), interviewController.availability);
interviewRouter.get('/:id', authorize(keys.interview.view), interviewController.get);
interviewRouter.put('/:id', authorize(keys.interview.edit), interviewController.update);
interviewRouter.post('/:id/cancel', authorize(keys.interview.edit), interviewController.cancel);
interviewRouter.put('/:id/feedback', authorize(keys.interview.edit), interviewController.giveFeedback);
interviewRouter.delete('/:id', authorize(keys.interview.delete), interviewController.remove);
