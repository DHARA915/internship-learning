import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { workTypeRequestController as c } from '../../controllers/employee/employee.workTypeRequest.controller.js';
import { bulkIdsSchema, commentSchema, workTypeRequestQuerySchema } from '../../validators/employee/employee.workTypeRequest.validator.js';

const W = P.workTypeRequest;

/**
 * /api/work-type-requests — Employee → Requests → Work Type Requests.
 * Row-level rules (scope, own request, status) run in the service; each row carries `can`.
 */
export const workTypeRequestRouter = Router();

// Every successful change tells open Requests pages to refresh (live, no page reload).
workTypeRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.workTypeRequests));
workTypeRequestRouter.get('/events', authorize(W.view), liveEvents.stream(LIVE_TOPICS.workTypeRequests));

workTypeRequestRouter.get('/', authorize(W.view), validateQuery(workTypeRequestQuerySchema), c.list);
workTypeRequestRouter.get('/export', authorize(W.export), validateQuery(workTypeRequestQuerySchema), c.exportCsv);
workTypeRequestRouter.get('/my-work-type', authorize(W.view), c.myWorkType);
workTypeRequestRouter.get('/options', authorize(W.create, W.edit), c.options);
workTypeRequestRouter.post('/', authorize(W.create), c.create);
workTypeRequestRouter.post('/bulk-approve', authorize(W.approve), validate(bulkIdsSchema), c.bulkApprove);
workTypeRequestRouter.post('/bulk-reject', authorize(W.approve), validate(bulkIdsSchema), c.bulkReject);
workTypeRequestRouter.post('/bulk-delete', authorize(W.delete), validate(bulkIdsSchema), c.bulkRemove);
workTypeRequestRouter.get('/:id', authorize(W.view), c.get);
workTypeRequestRouter.put('/:id', authorize(W.edit), c.update);
workTypeRequestRouter.delete('/:id', authorize(W.delete), c.remove);
workTypeRequestRouter.post('/:id/approve', authorize(W.approve), c.approve);
workTypeRequestRouter.post('/:id/reject', authorize(W.approve), c.reject);
workTypeRequestRouter.get('/:id/comments', authorize(W.view), c.comments);
workTypeRequestRouter.post('/:id/comments', authorize(W.view), validate(commentSchema), c.addComment);
