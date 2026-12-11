import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetHistoryController } from '../../controllers/asset/asset.history.controller.js';
import { assetHistoryQuerySchema } from '../../validators/asset/asset.history.validator.js';

/** /api/assets/history: who held which unit and when (read-only). */
export const assetHistoryRouter = Router();
assetHistoryRouter.get('/', authorize(keys.assetHistory.view), validateQuery(assetHistoryQuerySchema), assetHistoryController.list);
