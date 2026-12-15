import { Router } from 'express';
import { validateQuery } from '../../middlewares/validate.js';
import { uploadCandidateForm } from '../../middlewares/upload.js';
import { publicApplyLimiter } from '../../middlewares/rateLimiter.js';
import { publicOpeningController } from '../../controllers/recruitment/recruitment.public.controller.js';
import { publicOpeningQuerySchema } from '../../validators/recruitment/recruitment.public.validator.js';

/** /api/public/recruitment: the public careers page. No session, no permission — open to anyone. */
export const publicOpeningRouter = Router();
publicOpeningRouter.get('/openings', validateQuery(publicOpeningQuerySchema), publicOpeningController.list);
publicOpeningRouter.get('/openings/:id', publicOpeningController.get);
publicOpeningRouter.post('/openings/:id/apply', publicApplyLimiter, uploadCandidateForm, publicOpeningController.apply);
