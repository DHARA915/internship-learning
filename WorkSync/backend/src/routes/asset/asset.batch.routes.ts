import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetBatchController } from '../../controllers/asset/asset.batch.controller.js';
import { assetBatchQuerySchema } from '../../validators/asset/asset.batch.validator.js';

/** /api/assets/batches: the service checks the same keys again and validates the body. */
export const assetBatchRouter = Router();
assetBatchRouter.get('/', authorize(keys.assetBatch.view), validateQuery(assetBatchQuerySchema), assetBatchController.list);
assetBatchRouter.post('/', authorize(keys.assetBatch.create), assetBatchController.create);
assetBatchRouter.put('/:id', authorize(keys.assetBatch.edit), assetBatchController.update);
assetBatchRouter.delete('/:id', authorize(keys.assetBatch.delete), assetBatchController.remove);
