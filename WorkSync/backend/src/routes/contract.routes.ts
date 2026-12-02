import { Router } from 'express';
import { validate, validateQuery } from '../middlewares/validate.js';
import { uploadContractDocument } from '../middlewares/upload.js';
import { contractController } from '../controllers/contract.controller.js';
import { contractSchema, currentContractQuery } from '../validators/contract.validator.js';

/** /api/contracts (mounted behind `authenticate`). */
export const contractRouter = Router();

contractRouter.get('/current', validateQuery(currentContractQuery), contractController.current);
contractRouter.get('/:id', contractController.get);
contractRouter.post('/', validate(contractSchema), contractController.create);
contractRouter.put('/:id', validate(contractSchema), contractController.update);
contractRouter.delete('/:id', contractController.remove);
contractRouter.post('/:id/document', uploadContractDocument, contractController.uploadDocument);
contractRouter.delete('/:id/document', contractController.removeDocument);
