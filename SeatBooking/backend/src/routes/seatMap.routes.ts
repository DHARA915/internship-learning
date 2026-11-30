import { Router } from 'express';
import seatMapController from '../controllers/seatMap.controller.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import { seatMapIdParamSchema, seatMapListQuerySchema, seatMapSchema } from '../validators/seatMap.validator.js';

// Mounted at /api/seat-maps behind authenticate + authorize('admin') (see app.ts)
const router = Router();

router.get('/', validateQuery(seatMapListQuerySchema), seatMapController.list);
router.post('/', validateBody(seatMapSchema), seatMapController.create);
router.get('/:id', validateParams(seatMapIdParamSchema), seatMapController.get);
// PUT: the editor always sends the complete layout, which replaces the stored one
router.put('/:id', validateParams(seatMapIdParamSchema), validateBody(seatMapSchema), seatMapController.update);
router.delete('/:id', validateParams(seatMapIdParamSchema), seatMapController.remove);

export default router;
