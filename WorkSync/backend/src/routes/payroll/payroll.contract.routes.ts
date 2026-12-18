import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadContractDocument } from '../../middlewares/upload.js';
import { contractController } from '../../controllers/payroll/payroll.contract.controller.js';
import {
  contractIdsBody, contractListQuery, contractSchema, contractStatusBody, currentContractQuery, employeeDefaultsQuery,
} from '../../validators/payroll/payroll.contract.validator.js';

/** /api/contracts (mounted behind `authenticate`). Fixed paths are registered before /:id. */
export const contractRouter = Router();

contractRouter.get('/', authorize(PERMISSION_KEYS.contract.view), validateQuery(contractListQuery), contractController.list);
contractRouter.get('/ids', authorize(PERMISSION_KEYS.contract.view), validateQuery(contractListQuery), contractController.ids);
contractRouter.get('/export', authorize(PERMISSION_KEYS.contract.export), validateQuery(contractListQuery), contractController.exportCsv);
contractRouter.get('/current', authorize(PERMISSION_KEYS.contract.view), validateQuery(currentContractQuery), contractController.current);
contractRouter.get('/employee-defaults', authorize(PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit), validateQuery(employeeDefaultsQuery), contractController.employeeDefaults);
contractRouter.post('/bulk-delete', authorize(PERMISSION_KEYS.contract.delete), validate(contractIdsBody), contractController.bulkRemove);
contractRouter.get('/:id', authorize(PERMISSION_KEYS.contract.view), contractController.get);
contractRouter.post('/', authorize(PERMISSION_KEYS.contract.create), validate(contractSchema), contractController.create);
contractRouter.put('/:id', authorize(PERMISSION_KEYS.contract.edit), validate(contractSchema), contractController.update);
contractRouter.patch('/:id/status', authorize(PERMISSION_KEYS.contract.edit), validate(contractStatusBody), contractController.setStatus);
contractRouter.delete('/:id', authorize(PERMISSION_KEYS.contract.delete), contractController.remove);
contractRouter.post('/:id/document', authorize(PERMISSION_KEYS.contract.edit), uploadContractDocument, contractController.uploadDocument);
contractRouter.delete('/:id/document', authorize(PERMISSION_KEYS.contract.edit), contractController.removeDocument);
