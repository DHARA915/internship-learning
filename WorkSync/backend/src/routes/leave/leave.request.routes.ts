import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadLeaveRequestForm } from '../../middlewares/upload.js';
import { validateQuery } from '../../middlewares/validate.js';
import { leaveRequestController as controller } from '../../controllers/leave/leave.request.controller.js';
import { myRequestQuerySchema, previewQuerySchema } from '../../validators/leave/leave.request.validator.js';

/**
 * /api/leave/my-requests: My Leave Requests, always the signed-in employee's own. Create and change take multipart: `data` (JSON) and an optional `attachment`.
 * Whose request it is comes from the login, never from the request, so nobody can reach another person's.
 */
export const leaveRequestRouter = Router();
leaveRequestRouter.get('/', authorize(keys.myLeaveRequest.view), validateQuery(myRequestQuerySchema), controller.list);
leaveRequestRouter.get('/preview', authorize(keys.myLeaveRequest.view), validateQuery(previewQuerySchema), controller.preview);
leaveRequestRouter.get('/:id', authorize(keys.myLeaveRequest.view), controller.get);
leaveRequestRouter.post('/', authorize(keys.myLeaveRequest.create), uploadLeaveRequestForm, controller.create);
leaveRequestRouter.put('/:id', authorize(keys.myLeaveRequest.edit), uploadLeaveRequestForm, controller.update);
leaveRequestRouter.post('/:id/cancel', authorize(keys.myLeaveRequest.edit), controller.cancel);
leaveRequestRouter.delete('/:id', authorize(keys.myLeaveRequest.delete), controller.remove);
