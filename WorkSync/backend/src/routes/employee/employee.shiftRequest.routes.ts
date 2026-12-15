import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { shiftRequestController as c } from '../../controllers/employee/employee.shiftRequest.controller.js';
import { bulkIdsSchema, commentSchema, respondSchema, shiftRequestQuerySchema } from '../../validators/employee/employee.shiftRequest.validator.js';

const shiftRequestPermissions = PERMISSION_KEYS.shiftRequest;

/**
 * /api/shift-requests — Employee → Requests → Shift Requests (`tab=requests`) and Shift Allocations (`tab=allocations`, swaps).
 * Row-level rules (scope, own request, status, swap partner) run in the service; each row carries `can`.
 */
export const shiftRequestRouter = Router();

// Every successful change tells open Requests pages to refresh (live, no page reload).
shiftRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.shiftRequests));
shiftRequestRouter.get('/events', authorize(shiftRequestPermissions.view), liveEvents.stream(LIVE_TOPICS.shiftRequests));

shiftRequestRouter.get('/', authorize(shiftRequestPermissions.view), validateQuery(shiftRequestQuerySchema), c.list);
shiftRequestRouter.get('/export', authorize(shiftRequestPermissions.export), validateQuery(shiftRequestQuerySchema), c.exportCsv);
shiftRequestRouter.get('/options', authorize(shiftRequestPermissions.create, shiftRequestPermissions.edit), c.options);
shiftRequestRouter.get('/my-shift', authorize(shiftRequestPermissions.view), c.myShift);
shiftRequestRouter.post('/', authorize(shiftRequestPermissions.create), c.create);
shiftRequestRouter.post('/bulk-approve', authorize(shiftRequestPermissions.approve), validate(bulkIdsSchema), c.bulkApprove);
shiftRequestRouter.post('/bulk-reject', authorize(shiftRequestPermissions.approve), validate(bulkIdsSchema), c.bulkReject);
shiftRequestRouter.post('/bulk-delete', authorize(shiftRequestPermissions.delete), validate(bulkIdsSchema), c.bulkRemove);
shiftRequestRouter.post('/usage', authorize(shiftRequestPermissions.delete), validate(bulkIdsSchema), c.bulkUsage);
shiftRequestRouter.get('/:id', authorize(shiftRequestPermissions.view), c.get);
shiftRequestRouter.put('/:id', authorize(shiftRequestPermissions.edit), c.update);
shiftRequestRouter.get('/:id/usage', authorize(shiftRequestPermissions.delete), c.usage);
shiftRequestRouter.delete('/:id', authorize(shiftRequestPermissions.delete), c.remove);
shiftRequestRouter.post('/:id/approve', authorize(shiftRequestPermissions.approve), c.approve);
shiftRequestRouter.post('/:id/reject', authorize(shiftRequestPermissions.approve), c.reject);
shiftRequestRouter.post('/:id/respond', authorize(shiftRequestPermissions.view), validate(respondSchema), c.respond);
shiftRequestRouter.get('/:id/comments', authorize(shiftRequestPermissions.view), c.comments);
shiftRequestRouter.post('/:id/comments', authorize(shiftRequestPermissions.view), validate(commentSchema), c.addComment);
