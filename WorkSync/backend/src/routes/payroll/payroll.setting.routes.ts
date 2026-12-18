import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { payrollSettingController as controller } from '../../controllers/payroll/payroll.setting.controller.js';

const keys = PERMISSION_KEYS.payrollSetting;

/** /api/payroll/settings (Payroll → Configuration → Settings); the service checks the same keys again and validates the body. */
export const payrollSettingRouter = Router();
payrollSettingRouter.get('/', authorize(keys.view), controller.get);
payrollSettingRouter.put('/', authorize(keys.edit), controller.update);
