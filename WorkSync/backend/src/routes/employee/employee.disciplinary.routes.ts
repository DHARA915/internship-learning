import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadDisciplinaryForm } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { disciplinaryController as c } from '../../controllers/employee/employee.disciplinary.controller.js';
import { bulkIdsSchema, disciplinaryQuerySchema } from '../../validators/employee/employee.disciplinary.validator.js';

const disciplinaryActionPermissions = PERMISSION_KEYS.disciplinaryAction;

/**
 * /api/disciplinary-actions — Employee → Policies & Discipline → Disciplinary Actions.
 * Create / update take multipart: `data` (JSON) and an optional `attachment`. Scope checks run in the service.
 */
export const disciplinaryRouter = Router();

disciplinaryRouter.get('/', authorize(disciplinaryActionPermissions.view), validateQuery(disciplinaryQuerySchema), c.list);
disciplinaryRouter.get('/action-types', authorize(disciplinaryActionPermissions.view), c.actionTypes);
disciplinaryRouter.get('/options', authorize(disciplinaryActionPermissions.create, disciplinaryActionPermissions.edit), c.options);
disciplinaryRouter.post('/', authorize(disciplinaryActionPermissions.create), uploadDisciplinaryForm, c.create);
disciplinaryRouter.post('/bulk-delete', authorize(disciplinaryActionPermissions.delete), validate(bulkIdsSchema), c.bulkRemove);
disciplinaryRouter.post('/usage', authorize(disciplinaryActionPermissions.delete), validate(bulkIdsSchema), c.bulkUsage);
disciplinaryRouter.get('/:id', authorize(disciplinaryActionPermissions.view), c.get);
disciplinaryRouter.get('/:id/usage', authorize(disciplinaryActionPermissions.delete), c.usage);
disciplinaryRouter.put('/:id', authorize(disciplinaryActionPermissions.edit), uploadDisciplinaryForm, c.update);
disciplinaryRouter.delete('/:id', authorize(disciplinaryActionPermissions.delete), c.remove);
disciplinaryRouter.delete('/:id/employees/:employeeId', authorize(disciplinaryActionPermissions.edit), c.removeEmployee);
