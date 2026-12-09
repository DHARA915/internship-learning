import { isOrgType } from '../../validators/settings/settings.organization.validator.js';
import { Router } from 'express';
import { SUPER_ADMIN_ONLY, configKey, orgKey } from '../../permissions/index.js';
import { authorizeBy } from '../../middlewares/authorize.js';
import { isConfigType } from '../../validators/employee/employee.configuration.validator.js';
import { lookupController } from '../../controllers/employee/employee.lookup.controller.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { createLookupSchema, peopleQuerySchema } from '../../validators/employee/employee.lookup.validator.js';

/** /api/lookups (mounted behind `authenticate`). */
export const lookupRouter = Router();

lookupRouter.get('/employee', lookupController.employee);
/** GET /api/lookups/people?permission=attendance.activity.view: the employees and reporting managers a page's filters may offer, by the viewer's scope. */
lookupRouter.get('/people', validateQuery(peopleQuerySchema), lookupController.people);
/** POST /api/lookups/:type — e.g. work-types, job-positions (body: { name, parent_id? }) */
/** "Create New …" in the employee form needs create on that list's page or Configuration tab (other types: Super Admin only). */
const createKey = (type: string) => (isOrgType(type) ? orgKey(type, 'create') : isConfigType(type) ? configKey(type, 'create') : SUPER_ADMIN_ONLY);
lookupRouter.post('/:type', authorizeBy((req) => createKey(String(req.params.type))),
  validate(createLookupSchema), lookupController.create);
