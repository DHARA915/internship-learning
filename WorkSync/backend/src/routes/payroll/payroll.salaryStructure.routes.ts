import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { salaryStructureController as controller } from '../../controllers/payroll/payroll.salaryStructure.controller.js';
import { salaryStructureQuerySchema } from '../../validators/payroll/payroll.salaryStructure.validator.js';

const keys = PERMISSION_KEYS.salaryStructure;

/** /api/payroll/salary-structures (Payroll → Configuration → Salary Structures); the service checks the same keys again and validates the body. */
export const salaryStructureRouter = Router();
salaryStructureRouter.get('/', authorize(keys.view), validateQuery(salaryStructureQuerySchema), controller.list);
salaryStructureRouter.get('/options', authorize(keys.view, PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit), controller.options);
salaryStructureRouter.post('/preview', authorize(keys.view, PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit), controller.preview);
salaryStructureRouter.post('/', authorize(keys.create), controller.create);
salaryStructureRouter.get('/:id', authorize(keys.view), controller.get);
salaryStructureRouter.put('/:id', authorize(keys.edit), controller.update);
salaryStructureRouter.post('/:id/archive', authorize(keys.edit), controller.archive);
salaryStructureRouter.post('/:id/restore', authorize(keys.edit), controller.restore);
salaryStructureRouter.delete('/:id', authorize(keys.delete), controller.remove);
