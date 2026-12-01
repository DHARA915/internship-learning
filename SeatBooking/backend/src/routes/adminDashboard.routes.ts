import { Router } from 'express';
import dashboardController from '../controllers/dashboard.controller.js';
import { validateQuery } from '../middleware/validate.middleware.js';
import { dashboardQuerySchema } from '../validators/dashboard.validator.js';

// Mounted at /api/admin/dashboard behind authenticate + authorize('admin') (see app.ts)
const router = Router();

router.get('/', validateQuery(dashboardQuerySchema), dashboardController.get);

export default router;
