import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { workTypeRequestController as c } from '../../controllers/employee/employee.workTypeRequest.controller.js';
import { bulkIdsSchema, commentSchema, workTypeRequestQuerySchema } from '../../validators/employee/employee.workTypeRequest.validator.js';

const workTypeRequestPermissions = PERMISSION_KEYS.workTypeRequest;

/**
 * /api/work-type-requests — Employee → Requests → Work Type Requests.
 * Row-level rules (scope, own request, status) run in the service; each row carries `can`.
 */
export const workTypeRequestRouter = Router();

// Every successful change tells open Requests pages to refresh (live, no page reload).
workTypeRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.workTypeRequests));
workTypeRequestRouter.get('/events', authorize(workTypeRequestPermissions.view), liveEvents.stream(LIVE_TOPICS.workTypeRequests));

workTypeRequestRouter.get('/', authorize(workTypeRequestPermissions.view), validateQuery(workTypeRequestQuerySchema), c.list);
workTypeRequestRouter.get('/export', authorize(workTypeRequestPermissions.export), validateQuery(workTypeRequestQuerySchema), c.exportCsv);
workTypeRequestRouter.get('/my-work-type', authorize(workTypeRequestPermissions.view), c.myWorkType);
workTypeRequestRouter.get('/options', authorize(workTypeRequestPermissions.create, workTypeRequestPermissions.edit), c.options);
workTypeRequestRouter.post('/', authorize(workTypeRequestPermissions.create), c.create);
workTypeRequestRouter.post('/bulk-approve', authorize(workTypeRequestPermissions.approve), validate(bulkIdsSchema), c.bulkApprove);
workTypeRequestRouter.post('/bulk-reject', authorize(workTypeRequestPermissions.approve), validate(bulkIdsSchema), c.bulkReject);
workTypeRequestRouter.post('/bulk-delete', authorize(workTypeRequestPermissions.delete), validate(bulkIdsSchema), c.bulkRemove);
workTypeRequestRouter.post('/usage', authorize(workTypeRequestPermissions.delete), validate(bulkIdsSchema), c.bulkUsage);
workTypeRequestRouter.get('/:id', authorize(workTypeRequestPermissions.view), c.get);
workTypeRequestRouter.put('/:id', authorize(workTypeRequestPermissions.edit), c.update);
workTypeRequestRouter.get('/:id/usage', authorize(workTypeRequestPermissions.delete), c.usage);
workTypeRequestRouter.delete('/:id', authorize(workTypeRequestPermissions.delete), c.remove);
workTypeRequestRouter.post('/:id/approve', authorize(workTypeRequestPermissions.approve), c.approve);
workTypeRequestRouter.post('/:id/reject', authorize(workTypeRequestPermissions.approve), c.reject);
workTypeRequestRouter.get('/:id/comments', authorize(workTypeRequestPermissions.view), c.comments);
workTypeRequestRouter.post('/:id/comments', authorize(workTypeRequestPermissions.view), validate(commentSchema), c.addComment);
