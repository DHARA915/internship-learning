import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadDocumentRequestFile } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { documentRequestController as c } from '../../controllers/employee/employee.documentRequest.controller.js';
import {
  bulkIdsSchema, bulkRejectSchema, documentRequestQuerySchema, rejectSchema, versionSchema,
} from '../../validators/employee/employee.documentRequest.validator.js';

const documentRequestPermissions = PERMISSION_KEYS.documentRequest;

/**
 * /api/document-requests — Employee → Requests → Document Requests.
 * A request (accordion) asks employees for one document; each employee's document is an item.
 * Row-level rules (scope, own document, status, version) run in the service; rows carry `can`.
 */
export const documentRequestRouter = Router();

documentRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.documentRequests));
documentRequestRouter.get('/events', authorize(documentRequestPermissions.view), liveEvents.stream(LIVE_TOPICS.documentRequests));

documentRequestRouter.get('/', authorize(documentRequestPermissions.view), validateQuery(documentRequestQuerySchema), c.list);
documentRequestRouter.get('/options', authorize(documentRequestPermissions.create, documentRequestPermissions.edit), c.options);
documentRequestRouter.post('/', authorize(documentRequestPermissions.create), c.create);
documentRequestRouter.post('/bulk-delete', authorize(documentRequestPermissions.delete), validate(bulkIdsSchema), c.bulkRemove);
documentRequestRouter.post('/usage', authorize(documentRequestPermissions.delete), validate(bulkIdsSchema), c.bulkUsage);

documentRequestRouter.post('/items/bulk-approve', authorize(documentRequestPermissions.approve), validate(bulkIdsSchema), c.bulkApprove);
documentRequestRouter.post('/items/bulk-reject', authorize(documentRequestPermissions.approve), validate(bulkRejectSchema), c.bulkReject);
documentRequestRouter.post('/items/bulk-delete', authorize(documentRequestPermissions.delete), validate(bulkIdsSchema), c.bulkRemoveItems);
documentRequestRouter.get('/items/:id', authorize(documentRequestPermissions.view), c.item);
documentRequestRouter.put('/items/:id', authorize(documentRequestPermissions.upload), uploadDocumentRequestFile, c.upload);
documentRequestRouter.delete('/items/:id/file', authorize(documentRequestPermissions.upload), c.removeFile);
documentRequestRouter.post('/items/:id/approve', authorize(documentRequestPermissions.approve), validate(versionSchema), c.approve);
documentRequestRouter.post('/items/:id/reject', authorize(documentRequestPermissions.approve), validate(rejectSchema), c.reject);
documentRequestRouter.post('/items/:id/request-again', authorize(documentRequestPermissions.approve), validate(versionSchema), c.requestAgain);
documentRequestRouter.delete('/items/:id', authorize(documentRequestPermissions.delete), c.removeItem);

documentRequestRouter.get('/:id', authorize(documentRequestPermissions.view), c.get);
documentRequestRouter.put('/:id', authorize(documentRequestPermissions.edit), c.update);
documentRequestRouter.get('/:id/usage', authorize(documentRequestPermissions.delete), c.usage);
documentRequestRouter.delete('/:id', authorize(documentRequestPermissions.delete), c.remove);
