import { Router } from 'express';
import eventController from '../controllers/event.controller.js';
import { validateParams, validateQuery } from '../middleware/validate.middleware.js';
import { eventIdParamSchema, publicEventListQuerySchema } from '../validators/event.validator.js';

// Public (no login): published, upcoming events. Mounted at /api/events.
const router = Router();

router.get('/', validateQuery(publicEventListQuerySchema), eventController.listPublished);
router.get('/:id', validateParams(eventIdParamSchema), eventController.getPublished);

export default router;
