import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetDashboardController as controller } from '../../controllers/asset/asset.dashboard.controller.js';
import { assetDashboardQuerySchema } from '../../validators/asset/asset.dashboard.validator.js';

/** /api/assets/dashboard: my assets (`view=own`) or my team's / everyone's (`view=team`, by the permission's scope). */
export const assetDashboardRouter = Router();
assetDashboardRouter.get('/', authorize(keys.assetDashboard.view), validateQuery(assetDashboardQuerySchema), controller.get);
