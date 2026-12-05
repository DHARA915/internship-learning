import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadDisciplinaryForm } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { disciplinaryController as c } from '../../controllers/employee/employee.disciplinary.controller.js';
import { bulkIdsSchema, disciplinaryQuerySchema } from '../../validators/employee/employee.disciplinary.validator.js';

const D = P.disciplinaryAction;

/**
 * /api/disciplinary-actions — Employee → Policies & Discipline → Disciplinary Actions.
 * Create / update take multipart: `data` (JSON) and an optional `attachment`. Scope checks run in the service.
 */
export const disciplinaryRouter = Router();

disciplinaryRouter.get('/', authorize(D.view), validateQuery(disciplinaryQuerySchema), c.list);
disciplinaryRouter.get('/action-types', authorize(D.view), c.actionTypes);
disciplinaryRouter.get('/options', authorize(D.create, D.edit), c.options);
disciplinaryRouter.post('/', authorize(D.create), uploadDisciplinaryForm, c.create);
disciplinaryRouter.post('/bulk-delete', authorize(D.delete), validate(bulkIdsSchema), c.bulkRemove);
disciplinaryRouter.get('/:id', authorize(D.view), c.get);
disciplinaryRouter.put('/:id', authorize(D.edit), uploadDisciplinaryForm, c.update);
disciplinaryRouter.delete('/:id', authorize(D.delete), c.remove);
disciplinaryRouter.delete('/:id/employees/:employeeId', authorize(D.edit), c.removeEmployee);
