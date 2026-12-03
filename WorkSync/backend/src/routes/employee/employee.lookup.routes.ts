import { Router } from 'express';
import { lookupController } from '../../controllers/employee/employee.lookup.controller.js';
import { validate } from '../../middlewares/validate.js';
import { createLookupSchema } from '../../validators/employee/employee.lookup.validator.js';

/** /api/lookups (mounted behind `authenticate`). */
export const lookupRouter = Router();

lookupRouter.get('/employee', lookupController.employee);
/** POST /api/lookups/:type — e.g. work-types, job-positions (body: { name, parent_id? }) */
lookupRouter.post('/:type', validate(createLookupSchema), lookupController.create);
