import { Router } from 'express';
import eventController from '../controllers/event.controller.js';
import seatController from '../controllers/seat.controller.js';
import authenticate from '../middleware/auth.middleware.js';
import optionalAuthenticate from '../middleware/optionalAuth.middleware.js';
import { holdRateLimiter } from '../middleware/rateLimiter.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import { eventIdParamSchema, publicEventListQuerySchema } from '../validators/event.validator.js';
import { eventSeatParamsSchema, holdSeatSchema } from '../validators/seat.validator.js';

// Mounted at /api/events. Listing and seat maps are public; holding seats needs a login.
const router = Router();
const id = validateParams(eventIdParamSchema);

router.get('/', validateQuery(publicEventListQuerySchema), eventController.listPublished);
router.get('/:id', id, eventController.getPublished);

// seat picker
router.get('/:id/seats', id, optionalAuthenticate, seatController.availability);
router.get('/:id/holds/me', id, authenticate, seatController.mine);
router.post('/:id/holds', id, authenticate, holdRateLimiter, validateBody(holdSeatSchema), seatController.hold);
router.delete('/:id/holds/:seatId', validateParams(eventSeatParamsSchema), authenticate, holdRateLimiter, seatController.release);

export default router;
