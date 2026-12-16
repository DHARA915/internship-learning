import { Router } from 'express';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { validateQuery } from '../../middlewares/validate.js';
import { uploadCandidateForm } from '../../middlewares/upload.js';
import { publicApplyLimiter } from '../../middlewares/rateLimiter.js';
import { publicOpeningController } from '../../controllers/recruitment/recruitment.public.controller.js';
import { publicOpeningQuerySchema } from '../../validators/recruitment/recruitment.public.validator.js';

/** /api/public/recruitment: the public careers page. No session, no permission — open to anyone. */
export const publicOpeningRouter = Router();
/** Live "something changed" pings for the open careers page (topic name only, never data), so a publish / unpublish shows without a reload. */
publicOpeningRouter.get('/live', liveEvents.stream(LIVE_TOPICS.recruitment));
publicOpeningRouter.get('/openings', validateQuery(publicOpeningQuerySchema), publicOpeningController.list);
publicOpeningRouter.get('/openings/:id', publicOpeningController.get);
publicOpeningRouter.post('/openings/:id/apply', publicApplyLimiter, uploadCandidateForm, publicOpeningController.apply);
