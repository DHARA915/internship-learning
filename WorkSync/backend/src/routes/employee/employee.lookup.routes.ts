import { isOrgType } from '../../validators/settings/settings.organization.validator.js';
import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { lookupController } from '../../controllers/employee/employee.lookup.controller.js';
import { validate } from '../../middlewares/validate.js';
import { createLookupSchema } from '../../validators/employee/employee.lookup.validator.js';

/** /api/lookups (mounted behind `authenticate`). */
export const lookupRouter = Router();

lookupRouter.get('/employee', lookupController.employee);
/** POST /api/lookups/:type — e.g. work-types, job-positions (body: { name, parent_id? }) */
lookupRouter.post('/:type', (req, res, next) => authorize(isOrgType(String(req.params.type)) ? P.organization.create : P.configuration.create)(req, res, next),
  validate(createLookupSchema), lookupController.create);
