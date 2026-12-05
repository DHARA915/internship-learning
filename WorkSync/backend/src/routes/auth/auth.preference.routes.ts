import { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { preferenceController } from '../../controllers/auth/auth.preference.controller.js';
import { preferenceBodySchema } from '../../validators/auth/auth.preference.validator.js';

/** /api/preferences (mounted behind `authenticate`): the user's own list columns, profile tabs … No permission needed. */
export const preferenceRouter = Router();

preferenceRouter.get('/', preferenceController.list);
preferenceRouter.put('/:key', validate(preferenceBodySchema), preferenceController.save);
preferenceRouter.delete('/:key', preferenceController.remove);
