import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadDocumentRequestFile } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { documentRequestController as c } from '../../controllers/employee/employee.documentRequest.controller.js';
import {
  bulkIdsSchema, bulkRejectSchema, documentRequestQuerySchema, rejectSchema, versionSchema,
} from '../../validators/employee/employee.documentRequest.validator.js';

const D = P.documentRequest;

/**
 * /api/document-requests — Employee → Requests → Document Requests.
 * A request (accordion) asks employees for one document; each employee's document is an item.
 * Row-level rules (scope, own document, status, version) run in the service; rows carry `can`.
 */
export const documentRequestRouter = Router();

documentRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.documentRequests));
documentRequestRouter.get('/events', authorize(D.view), liveEvents.stream(LIVE_TOPICS.documentRequests));

documentRequestRouter.get('/', authorize(D.view), validateQuery(documentRequestQuerySchema), c.list);
documentRequestRouter.get('/options', authorize(D.create, D.edit), c.options);
documentRequestRouter.post('/', authorize(D.create), c.create);
documentRequestRouter.post('/bulk-delete', authorize(D.delete), validate(bulkIdsSchema), c.bulkRemove);

documentRequestRouter.post('/items/bulk-approve', authorize(D.approve), validate(bulkIdsSchema), c.bulkApprove);
documentRequestRouter.post('/items/bulk-reject', authorize(D.approve), validate(bulkRejectSchema), c.bulkReject);
documentRequestRouter.post('/items/bulk-delete', authorize(D.delete), validate(bulkIdsSchema), c.bulkRemoveItems);
documentRequestRouter.get('/items/:id', authorize(D.view), c.item);
documentRequestRouter.put('/items/:id', authorize(D.upload), uploadDocumentRequestFile, c.upload);
documentRequestRouter.delete('/items/:id/file', authorize(D.upload), c.removeFile);
documentRequestRouter.post('/items/:id/approve', authorize(D.approve), validate(versionSchema), c.approve);
documentRequestRouter.post('/items/:id/reject', authorize(D.approve), validate(rejectSchema), c.reject);
documentRequestRouter.post('/items/:id/request-again', authorize(D.approve), validate(versionSchema), c.requestAgain);
documentRequestRouter.delete('/items/:id', authorize(D.delete), c.removeItem);

documentRequestRouter.get('/:id', authorize(D.view), c.get);
documentRequestRouter.put('/:id', authorize(D.edit), c.update);
documentRequestRouter.delete('/:id', authorize(D.delete), c.remove);
