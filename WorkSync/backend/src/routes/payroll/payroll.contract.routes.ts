import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadContractDocument } from '../../middlewares/upload.js';
import { contractController } from '../../controllers/payroll/payroll.contract.controller.js';
import {
  contractIdsBody, contractListQuery, contractSchema, contractStatusBody, currentContractQuery,
} from '../../validators/payroll/payroll.contract.validator.js';

/** /api/contracts (mounted behind `authenticate`). Fixed paths are registered before /:id. */
export const contractRouter = Router();

contractRouter.get('/', authorize(P.contract.view), validateQuery(contractListQuery), contractController.list);
contractRouter.get('/ids', authorize(P.contract.view), validateQuery(contractListQuery), contractController.ids);
contractRouter.get('/export', authorize(P.contract.export), validateQuery(contractListQuery), contractController.exportCsv);
contractRouter.get('/current', authorize(P.contract.view), validateQuery(currentContractQuery), contractController.current);
contractRouter.post('/bulk-delete', authorize(P.contract.delete), validate(contractIdsBody), contractController.bulkRemove);
contractRouter.get('/:id', authorize(P.contract.view), contractController.get);
contractRouter.post('/', authorize(P.contract.create), validate(contractSchema), contractController.create);
contractRouter.put('/:id', authorize(P.contract.edit), validate(contractSchema), contractController.update);
contractRouter.patch('/:id/status', authorize(P.contract.edit), validate(contractStatusBody), contractController.setStatus);
contractRouter.delete('/:id', authorize(P.contract.delete), contractController.remove);
contractRouter.post('/:id/document', authorize(P.contract.edit), uploadContractDocument, contractController.uploadDocument);
contractRouter.delete('/:id/document', authorize(P.contract.edit), contractController.removeDocument);
