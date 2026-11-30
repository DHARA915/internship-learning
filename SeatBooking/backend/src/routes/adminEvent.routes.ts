import { Router } from 'express';
import eventController from '../controllers/event.controller.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import { adminEventListQuerySchema, eventIdParamSchema, eventSchema } from '../validators/event.validator.js';

// Mounted at /api/admin/events behind authenticate + authorize('admin') (see app.ts)
const router = Router();
const id = validateParams(eventIdParamSchema);

router.get('/', validateQuery(adminEventListQuerySchema), eventController.list);
router.post('/', validateBody(eventSchema), eventController.create);
router.get('/:id', id, eventController.get);
// PUT: the form always sends the complete event
router.put('/:id', id, validateBody(eventSchema), eventController.update);
router.post('/:id/publish', id, eventController.publish);
router.post('/:id/cancel', id, eventController.cancel);
router.delete('/:id', id, eventController.remove);

export default router;
