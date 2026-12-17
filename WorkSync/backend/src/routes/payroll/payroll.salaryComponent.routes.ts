import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { salaryComponentController as controller } from '../../controllers/payroll/payroll.salaryComponent.controller.js';
import { salaryComponentQuerySchema } from '../../validators/payroll/payroll.salaryComponent.validator.js';

const keys = PERMISSION_KEYS.salaryComponent;

/** /api/payroll/salary-components (Payroll → Configuration → Allowances and Deductions); the service checks the same keys again and validates the body. */
export const salaryComponentRouter = Router();
salaryComponentRouter.get('/', authorize(keys.view), validateQuery(salaryComponentQuerySchema), controller.list);
salaryComponentRouter.post('/', authorize(keys.create), controller.create);
salaryComponentRouter.get('/:id', authorize(keys.view), controller.get);
salaryComponentRouter.put('/:id', authorize(keys.edit), controller.update);
salaryComponentRouter.post('/:id/archive', authorize(keys.edit), controller.archive);
salaryComponentRouter.post('/:id/restore', authorize(keys.edit), controller.restore);
salaryComponentRouter.delete('/:id', authorize(keys.delete), controller.remove);
