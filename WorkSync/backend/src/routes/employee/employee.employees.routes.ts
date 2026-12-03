import { Router } from 'express';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadEmployeeDocument, uploadPhoto } from '../../middlewares/upload.js';
import { employeeController } from '../../controllers/employee/employee.employees.controller.js';
import { employeeProfileController as profile } from '../../controllers/employee/employee.profile.controller.js';
import { historyQuerySchema, noteSchema } from '../../validators/employee/employee.profile.validator.js';
import { archiveBodySchema, employeeSchema, idsBodySchema, listQuerySchema } from '../../validators/employee/employee.employees.validator.js';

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

// Profile tabs
employeeRouter.get('/:id/notes', profile.notes);
employeeRouter.post('/:id/notes', validate(noteSchema), profile.addNote);
employeeRouter.delete('/:id/notes/:noteId', profile.removeNote);
employeeRouter.get('/:id/documents', profile.documents);
employeeRouter.post('/:id/documents', uploadEmployeeDocument, profile.addDocument);
employeeRouter.delete('/:id/documents/:docId', profile.removeDocument);
employeeRouter.get('/:id/history', validateQuery(historyQuerySchema), profile.history);
