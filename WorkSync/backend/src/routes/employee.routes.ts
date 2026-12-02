import { Router } from 'express';
import { validate, validateQuery } from '../middlewares/validate.js';
import { uploadPhoto } from '../middlewares/upload.js';
import { employeeController } from '../controllers/employee.controller.js';
import { archiveBodySchema, employeeSchema, idsBodySchema, listQuerySchema } from '../validators/employee.validator.js';

/** /api/employees (mounted behind `authenticate`). */
export const employeeRouter = Router();

employeeRouter.get('/', validateQuery(listQuerySchema), employeeController.list);
employeeRouter.get('/next-badge', employeeController.nextBadge);
employeeRouter.get('/ids', validateQuery(listQuerySchema), employeeController.ids);
employeeRouter.get('/export', validateQuery(listQuerySchema), employeeController.exportCsv);
employeeRouter.post('/archive', validate(archiveBodySchema), employeeController.archive);
employeeRouter.post('/bulk-delete', validate(idsBodySchema), employeeController.bulkRemove);
employeeRouter.get('/:id', employeeController.get);
employeeRouter.post('/', validate(employeeSchema), employeeController.create);
employeeRouter.put('/:id', validate(employeeSchema), employeeController.update);
employeeRouter.delete('/:id', employeeController.remove);
employeeRouter.post('/:id/photo', uploadPhoto, employeeController.uploadPhoto);
employeeRouter.delete('/:id/photo', employeeController.removePhoto);
