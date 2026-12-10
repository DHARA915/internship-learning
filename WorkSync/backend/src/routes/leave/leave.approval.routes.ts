import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { leaveApprovalController as controller } from '../../controllers/leave/leave.approval.controller.js';
import { approvalQuerySchema, approveSchema, bulkSchema, cancelSchema, rejectSchema } from '../../validators/leave/leave.approval.validator.js';

/** /api/leave/requests: Leave Requests, for whoever holds the approve permission over the employee. The service checks the scope of every request again. */
export const leaveApprovalRouter = Router();
leaveApprovalRouter.get('/', authorize(keys.leaveRequest.view), validateQuery(approvalQuerySchema), controller.list);
leaveApprovalRouter.post('/bulk-approve', authorize(keys.leaveRequest.approve), validate(bulkSchema), controller.bulkApprove);
leaveApprovalRouter.post('/bulk-reject', authorize(keys.leaveRequest.approve), validate(bulkSchema), controller.bulkReject);
leaveApprovalRouter.get('/:id', authorize(keys.leaveRequest.view), controller.get);
leaveApprovalRouter.post('/:id/approve', authorize(keys.leaveRequest.approve), validate(approveSchema), controller.approve);
leaveApprovalRouter.post('/:id/reject', authorize(keys.leaveRequest.approve), validate(rejectSchema), controller.reject);
leaveApprovalRouter.post('/:id/cancel', authorize(keys.leaveRequest.edit), validate(cancelSchema), controller.cancel);
