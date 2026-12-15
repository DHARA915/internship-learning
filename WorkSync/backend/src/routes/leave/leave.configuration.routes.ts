import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { companyLeaveController, holidayController, leaveTypeController, restrictedPeriodController } from '../../controllers/leave/leave.configuration.controller.js';
import { archiveSchema, holidayQuerySchema, leaveTypeQuerySchema, restrictedPeriodQuerySchema } from '../../validators/leave/leave.configuration.validator.js';

/** /api/leave/leave-types: the services check the same keys again and validate the body. */
export const leaveTypeRouter = Router();
leaveTypeRouter.get('/', authorize(keys.leaveType.view), validateQuery(leaveTypeQuerySchema), leaveTypeController.list);
leaveTypeRouter.post('/', authorize(keys.leaveType.create), leaveTypeController.create);
leaveTypeRouter.get('/:id', authorize(keys.leaveType.view), leaveTypeController.get);
leaveTypeRouter.put('/:id', authorize(keys.leaveType.edit), leaveTypeController.update);
leaveTypeRouter.patch('/:id/active', authorize(keys.leaveType.edit), validate(archiveSchema), leaveTypeController.setActive);
leaveTypeRouter.get('/:id/usage', authorize(keys.leaveType.delete), leaveTypeController.usage);
leaveTypeRouter.delete('/:id', authorize(keys.leaveType.delete), leaveTypeController.remove);

/** /api/leave/holidays */
export const holidayRouter = Router();
holidayRouter.get('/', authorize(keys.holiday.view), validateQuery(holidayQuerySchema), holidayController.list);
holidayRouter.post('/', authorize(keys.holiday.create), holidayController.create);
holidayRouter.get('/:id', authorize(keys.holiday.view), holidayController.get);
holidayRouter.put('/:id', authorize(keys.holiday.edit), holidayController.update);
holidayRouter.get('/:id/usage', authorize(keys.holiday.delete), holidayController.usage);
holidayRouter.delete('/:id', authorize(keys.holiday.delete), holidayController.remove);

/** /api/leave/company-leaves */
export const companyLeaveRouter = Router();
companyLeaveRouter.get('/', authorize(keys.companyLeave.view), companyLeaveController.list);
companyLeaveRouter.post('/', authorize(keys.companyLeave.create), companyLeaveController.create);
companyLeaveRouter.put('/:id', authorize(keys.companyLeave.edit), companyLeaveController.update);
companyLeaveRouter.delete('/:id', authorize(keys.companyLeave.delete), companyLeaveController.remove);

/** /api/leave/restricted-periods */
export const restrictedPeriodRouter = Router();
restrictedPeriodRouter.get('/', authorize(keys.restrictedPeriod.view), validateQuery(restrictedPeriodQuerySchema), restrictedPeriodController.list);
restrictedPeriodRouter.post('/', authorize(keys.restrictedPeriod.create), restrictedPeriodController.create);
restrictedPeriodRouter.get('/:id', authorize(keys.restrictedPeriod.view), restrictedPeriodController.get);
restrictedPeriodRouter.put('/:id', authorize(keys.restrictedPeriod.edit), restrictedPeriodController.update);
restrictedPeriodRouter.get('/:id/usage', authorize(keys.restrictedPeriod.delete), restrictedPeriodController.usage);
restrictedPeriodRouter.delete('/:id', authorize(keys.restrictedPeriod.delete), restrictedPeriodController.remove);
