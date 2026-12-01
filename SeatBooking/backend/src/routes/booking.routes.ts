import { Router } from 'express';
import bookingController from '../controllers/booking.controller.js';
import { holdRateLimiter } from '../middleware/rateLimiter.middleware.js';
import { validateBody, validateParams } from '../middleware/validate.middleware.js';
import { bookingIdParamSchema, createBookingSchema } from '../validators/booking.validator.js';

// Mounted at /api/bookings behind authenticate (see app.ts)
const router = Router();
const id = validateParams(bookingIdParamSchema);

router.get('/', bookingController.listMine);
router.post('/', holdRateLimiter, validateBody(createBookingSchema), bookingController.create);
router.get('/:id', id, bookingController.get);
router.post('/:id/cancel', id, holdRateLimiter, bookingController.cancel);

export default router;
