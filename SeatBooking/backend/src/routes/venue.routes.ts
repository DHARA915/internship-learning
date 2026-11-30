import { Router } from 'express';
import venueController from '../controllers/venue.controller.js';

import { validateBody, validateParams } from '../middleware/validate.middleware.js';
import { createVenueSchema, updateVenueSchema, venueIdParamSchema } from '../validators/venue.validator.js';

const router = Router();


router.get('/', venueController.list);
router.post('/', validateBody(createVenueSchema), venueController.create);
router.get('/:id', validateParams(venueIdParamSchema), venueController.get);
router.patch('/:id', validateParams(venueIdParamSchema), validateBody(updateVenueSchema), venueController.update);
router.delete('/:id', validateParams(venueIdParamSchema), venueController.remove);

export default router;