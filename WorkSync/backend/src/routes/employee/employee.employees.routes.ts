import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadEmployeeDocument, uploadPhoto } from '../../middlewares/upload.js';
import { employeeController } from '../../controllers/employee/employee.employees.controller.js';
import { employeeProfileController as profile } from '../../controllers/employee/employee.profile.controller.js';
import { historyQuerySchema, noteSchema } from '../../validators/employee/employee.profile.validator.js';
import { archiveBodySchema, employeeSchema, idsBodySchema, listQuerySchema } from '../../validators/employee/employee.employees.validator.js';

/** /api/employees (mounted behind a session). `authorize` checks the permission; services check each record's scope. */
export const employeeRouter = Router();

employeeRouter.get('/', authorize(P.employee.view), validateQuery(listQuerySchema), employeeController.list);
employeeRouter.get('/next-badge', authorize(P.employee.create), employeeController.nextBadge);
employeeRouter.get('/ids', authorize(P.employee.view), validateQuery(listQuerySchema), employeeController.ids);
employeeRouter.get('/export', authorize(P.employee.export), validateQuery(listQuerySchema), employeeController.exportCsv);
employeeRouter.post('/archive', authorize(P.employee.archive), validate(archiveBodySchema), employeeController.archive);
employeeRouter.post('/bulk-delete', authorize(P.employee.delete), validate(idsBodySchema), employeeController.bulkRemove);
employeeRouter.get('/:id', authorize(P.employee.view), employeeController.get);
employeeRouter.post('/', authorize(P.employee.create), validate(employeeSchema), employeeController.create);
employeeRouter.put('/:id', authorize(P.employee.edit), validate(employeeSchema), employeeController.update);
employeeRouter.delete('/:id', authorize(P.employee.delete), employeeController.remove);
employeeRouter.post('/:id/photo', authorize(P.employee.edit), uploadPhoto, employeeController.uploadPhoto);
employeeRouter.delete('/:id/photo', authorize(P.employee.edit), employeeController.removePhoto);

// Profile tabs
employeeRouter.get('/:id/notes', authorize(P.note.view), profile.notes);
employeeRouter.post('/:id/notes', authorize(P.note.create), validate(noteSchema), profile.addNote);
employeeRouter.delete('/:id/notes/:noteId', authorize(P.note.delete), profile.removeNote);
employeeRouter.get('/:id/documents', authorize(P.document.view), profile.documents);
employeeRouter.post('/:id/documents', authorize(P.document.create), uploadEmployeeDocument, profile.addDocument);
employeeRouter.delete('/:id/documents/:docId', authorize(P.document.delete), profile.removeDocument);
employeeRouter.get('/:id/history', authorize(P.employee.view), validateQuery(historyQuerySchema), profile.history);
