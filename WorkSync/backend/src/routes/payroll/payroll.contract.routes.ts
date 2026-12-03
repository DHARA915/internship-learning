import { Router } from 'express';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { uploadContractDocument } from '../../middlewares/upload.js';
import { contractController } from '../../controllers/payroll/payroll.contract.controller.js';
import {
  contractIdsBody, contractListQuery, contractSchema, contractStatusBody, currentContractQuery,
} from '../../validators/payroll/payroll.contract.validator.js';

/** /api/contracts (mounted behind `authenticate`). Fixed paths are registered before /:id. */
export const contractRouter = Router();

contractRouter.get('/', validateQuery(contractListQuery), contractController.list);
contractRouter.get('/ids', validateQuery(contractListQuery), contractController.ids);
contractRouter.get('/export', validateQuery(contractListQuery), contractController.exportCsv);
contractRouter.get('/current', validateQuery(currentContractQuery), contractController.current);
contractRouter.post('/bulk-delete', validate(contractIdsBody), contractController.bulkRemove);
contractRouter.get('/:id', contractController.get);
contractRouter.post('/', validate(contractSchema), contractController.create);
contractRouter.put('/:id', validate(contractSchema), contractController.update);
contractRouter.patch('/:id/status', validate(contractStatusBody), contractController.setStatus);
contractRouter.delete('/:id', contractController.remove);
contractRouter.post('/:id/document', uploadContractDocument, contractController.uploadDocument);
contractRouter.delete('/:id/document', contractController.removeDocument);
