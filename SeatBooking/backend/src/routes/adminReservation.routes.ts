import { Router } from 'express';
import bookingController from '../controllers/booking.controller.js';
import { validateQuery } from '../middleware/validate.middleware.js';
import { adminReservationQuerySchema } from '../validators/booking.validator.js';

// Mounted at /api/admin/reservations behind authenticate + authorize('admin') (see app.ts)
const router = Router();

router.get('/', validateQuery(adminReservationQuerySchema), bookingController.listAll);

export default router;
