import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { shiftRequestController as c } from '../../controllers/employee/employee.shiftRequest.controller.js';
import { bulkIdsSchema, commentSchema, respondSchema, shiftRequestQuerySchema } from '../../validators/employee/employee.shiftRequest.validator.js';

const S = P.shiftRequest;

/**
 * /api/shift-requests — Employee → Requests → Shift Requests (`tab=requests`) and Shift Allocations (`tab=allocations`, swaps).
 * Row-level rules (scope, own request, status, swap partner) run in the service; each row carries `can`.
 */
export const shiftRequestRouter = Router();

// Every successful change tells open Requests pages to refresh (live, no page reload).
shiftRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.shiftRequests));
shiftRequestRouter.get('/events', authorize(S.view), liveEvents.stream(LIVE_TOPICS.shiftRequests));

shiftRequestRouter.get('/', authorize(S.view), validateQuery(shiftRequestQuerySchema), c.list);
shiftRequestRouter.get('/export', authorize(S.export), validateQuery(shiftRequestQuerySchema), c.exportCsv);
shiftRequestRouter.get('/options', authorize(S.create, S.edit), c.options);
shiftRequestRouter.get('/my-shift', authorize(S.view), c.myShift);
shiftRequestRouter.post('/', authorize(S.create), c.create);
shiftRequestRouter.post('/bulk-approve', authorize(S.approve), validate(bulkIdsSchema), c.bulkApprove);
shiftRequestRouter.post('/bulk-reject', authorize(S.approve), validate(bulkIdsSchema), c.bulkReject);
shiftRequestRouter.post('/bulk-delete', authorize(S.delete), validate(bulkIdsSchema), c.bulkRemove);
shiftRequestRouter.get('/:id', authorize(S.view), c.get);
shiftRequestRouter.put('/:id', authorize(S.edit), c.update);
shiftRequestRouter.delete('/:id', authorize(S.delete), c.remove);
shiftRequestRouter.post('/:id/approve', authorize(S.approve), c.approve);
shiftRequestRouter.post('/:id/reject', authorize(S.approve), c.reject);
shiftRequestRouter.post('/:id/respond', authorize(S.view), validate(respondSchema), c.respond);
shiftRequestRouter.get('/:id/comments', authorize(S.view), c.comments);
shiftRequestRouter.post('/:id/comments', authorize(S.view), validate(commentSchema), c.addComment);
