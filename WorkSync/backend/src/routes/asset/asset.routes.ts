import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetController } from '../../controllers/asset/asset.controller.js';
import { assetItemQuerySchema, assetQuerySchema } from '../../validators/asset/asset.validator.js';

/** /api/assets/assets: the services check the same keys again and validate the body. */
export const assetRouter = Router();
assetRouter.get('/', authorize(keys.asset.view), validateQuery(assetQuerySchema), assetController.list);
assetRouter.post('/', authorize(keys.asset.create), assetController.create);
assetRouter.get('/preview', authorize(keys.asset.create), assetController.preview);
assetRouter.get('/:id', authorize(keys.asset.view), assetController.get);
assetRouter.put('/:id', authorize(keys.asset.edit), assetController.update);
assetRouter.get('/:id/usage', authorize(keys.asset.delete), assetController.usage);
assetRouter.delete('/:id', authorize(keys.asset.delete), assetController.remove);
assetRouter.get('/:id/items', authorize(keys.asset.view), validateQuery(assetItemQuerySchema), assetController.items);
assetRouter.post('/:id/items/:itemId/duplicate', authorize(keys.asset.create), assetController.duplicateItem);
assetRouter.put('/:id/items/:itemId', authorize(keys.asset.edit), assetController.updateItem);
assetRouter.delete('/:id/items/:itemId', authorize(keys.asset.delete), assetController.removeItem);
