import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { leaveBalanceController as controller } from '../../controllers/leave/leave.balance.controller.js';
import { balanceQuerySchema } from '../../validators/leave/leave.balance.validator.js';

/** /api/leave/balances: the Leave Balance page (my balances, or my team's). The history of one balance is shared with Assigned Leave. */
export const leaveBalanceRouter = Router();
leaveBalanceRouter.get('/', authorize(keys.leaveBalance.view), validateQuery(balanceQuerySchema), controller.list);
leaveBalanceRouter.get('/:id/ledger', authorize(keys.leaveBalance.view, keys.assignedLeave.view), controller.ledger);

/** /api/leave/assigned-leaves: Assigned Leave (HR): every balance in scope, and giving, changing and removing leave days. */
export const assignedLeaveRouter = Router();
assignedLeaveRouter.get('/', authorize(keys.assignedLeave.view), validateQuery(balanceQuerySchema), controller.listAssigned);
assignedLeaveRouter.post('/', authorize(keys.assignedLeave.create), controller.assign);
assignedLeaveRouter.put('/:id', authorize(keys.assignedLeave.edit), controller.adjust);
assignedLeaveRouter.get('/:id/usage', authorize(keys.assignedLeave.delete), controller.usage);
assignedLeaveRouter.delete('/:id', authorize(keys.assignedLeave.delete), controller.remove);
