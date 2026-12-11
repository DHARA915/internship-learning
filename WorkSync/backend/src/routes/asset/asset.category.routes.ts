import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetCategoryController } from '../../controllers/asset/asset.category.controller.js';
import { assetCategoryQuerySchema } from '../../validators/asset/asset.category.validator.js';

/** /api/assets/categories: the service checks the same keys again and validates the body. */
export const assetCategoryRouter = Router();
assetCategoryRouter.get('/', authorize(keys.assetCategory.view), validateQuery(assetCategoryQuerySchema), assetCategoryController.list);
assetCategoryRouter.post('/', authorize(keys.assetCategory.create), assetCategoryController.create);
assetCategoryRouter.put('/:id', authorize(keys.assetCategory.edit), assetCategoryController.update);
assetCategoryRouter.delete('/:id', authorize(keys.assetCategory.delete), assetCategoryController.remove);
