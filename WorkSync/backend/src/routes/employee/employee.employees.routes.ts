import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadEmployeeDocument, uploadPhoto } from '../../middlewares/upload.js';
import { employeeController } from '../../controllers/employee/employee.employees.controller.js';
import { employeeProfileController as profile } from '../../controllers/employee/employee.profile.controller.js';
import { historyQuerySchema, noteSchema } from '../../validators/employee/employee.profile.validator.js';
import { archiveBodySchema, employeeSchema, idsBodySchema, listQuerySchema } from '../../validators/employee/employee.employees.validator.js';

/** /api/employees (mounted behind a session). `authorize` checks the permission; services check each record's scope. */
export const employeeRouter = Router();

employeeRouter.get('/', authorize(PERMISSION_KEYS.employee.view), validateQuery(listQuerySchema), employeeController.list);
employeeRouter.get('/next-badge', authorize(PERMISSION_KEYS.employee.create), employeeController.nextBadge);
employeeRouter.get('/ids', authorize(PERMISSION_KEYS.employee.view), validateQuery(listQuerySchema), employeeController.ids);
employeeRouter.get('/export', authorize(PERMISSION_KEYS.employee.export), validateQuery(listQuerySchema), employeeController.exportCsv);
employeeRouter.post('/archive', authorize(PERMISSION_KEYS.employee.archive), validate(archiveBodySchema), employeeController.archive);
employeeRouter.post('/bulk-delete', authorize(PERMISSION_KEYS.employee.delete), validate(idsBodySchema), employeeController.bulkRemove);
employeeRouter.post('/usage', authorize(PERMISSION_KEYS.employee.delete), validate(idsBodySchema), employeeController.bulkUsage);
employeeRouter.get('/:id', authorize(PERMISSION_KEYS.employee.view), employeeController.get);
employeeRouter.post('/', authorize(PERMISSION_KEYS.employee.create), validate(employeeSchema), employeeController.create);
employeeRouter.put('/:id', authorize(PERMISSION_KEYS.employee.edit), validate(employeeSchema), employeeController.update);
employeeRouter.get('/:id/usage', authorize(PERMISSION_KEYS.employee.delete), employeeController.usage);
employeeRouter.delete('/:id', authorize(PERMISSION_KEYS.employee.delete), employeeController.remove);
employeeRouter.post('/:id/photo', authorize(PERMISSION_KEYS.employee.edit), uploadPhoto, employeeController.uploadPhoto);
employeeRouter.delete('/:id/photo', authorize(PERMISSION_KEYS.employee.edit), employeeController.removePhoto);

// Profile tabs
employeeRouter.get('/:id/notes', authorize(PERMISSION_KEYS.note.view), profile.notes);
employeeRouter.post('/:id/notes', authorize(PERMISSION_KEYS.note.create), validate(noteSchema), profile.addNote);
employeeRouter.delete('/:id/notes/:noteId', authorize(PERMISSION_KEYS.note.delete), profile.removeNote);
employeeRouter.get('/:id/documents', authorize(PERMISSION_KEYS.document.view), profile.documents);
employeeRouter.post('/:id/documents', authorize(PERMISSION_KEYS.document.create), uploadEmployeeDocument, profile.addDocument);
employeeRouter.delete('/:id/documents/:docId', authorize(PERMISSION_KEYS.document.delete), profile.removeDocument);
employeeRouter.get('/:id/history', authorize(PERMISSION_KEYS.employee.view), validateQuery(historyQuerySchema), profile.history);
