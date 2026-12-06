import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { shiftRequestController as c } from '../../controllers/employee/employee.shiftRequest.controller.js';
import { bulkIdsSchema, commentSchema, respondSchema, shiftRequestQuerySchema } from '../../validators/employee/employee.shiftRequest.validator.js';

const S = P.shiftRequest;

/**
 * /api/shift-requests — Employee → Requests → Shift Requests (`tab=requests`) and Shift Allocations (`tab=allocations`, swaps).
 * Row-level rules (scope, own request, status, swap partner) run in the service; each row carries `can`.
 */
export const shiftRequestRouter = Router();

shiftRequestRouter.get('/', authorize(S.view), validateQuery(shiftRequestQuerySchema), c.list);
shiftRequestRouter.get('/export', authorize(S.export), validateQuery(shiftRequestQuerySchema), c.exportCsv);
shiftRequestRouter.get('/options', authorize(S.create, S.edit), c.options);
shiftRequestRouter.post('/', authorize(S.create), c.create);
shiftRequestRouter.post('/bulk-approve', authorize(S.approve), validate(bulkIdsSchema), c.bulkApprove);
shiftRequestRouter.post('/bulk-reject', authorize(S.approve, S.edit), validate(bulkIdsSchema), c.bulkReject);
shiftRequestRouter.post('/bulk-delete', authorize(S.delete), validate(bulkIdsSchema), c.bulkRemove);
shiftRequestRouter.get('/:id', authorize(S.view), c.get);
shiftRequestRouter.put('/:id', authorize(S.edit), c.update);
shiftRequestRouter.delete('/:id', authorize(S.delete), c.remove);
shiftRequestRouter.post('/:id/approve', authorize(S.approve), c.approve);
shiftRequestRouter.post('/:id/reject', authorize(S.approve, S.edit), c.reject);
shiftRequestRouter.post('/:id/respond', authorize(S.view), validate(respondSchema), c.respond);
shiftRequestRouter.get('/:id/comments', authorize(S.view), c.comments);
shiftRequestRouter.post('/:id/comments', authorize(S.view), validate(commentSchema), c.addComment);
