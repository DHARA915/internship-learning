import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadAssetImage } from '../../middlewares/upload.js';
import { validateQuery } from '../../middlewares/validate.js';
import { assetRequestController, assetReturnController, myAssetController } from '../../controllers/asset/asset.request.controller.js';
import { assetRequestQuerySchema, assetReturnQuerySchema, myAssetQuerySchema } from '../../validators/asset/asset.request.validator.js';

/** /api/assets/my-assets: the signed-in employee's own requests and returns (whose they are comes from the login). Returns take multipart: `data` (JSON) and an optional `image`. */
export const myAssetRouter = Router();
myAssetRouter.get('/', authorize(keys.myAsset.view), validateQuery(myAssetQuerySchema), myAssetController.list);
myAssetRouter.get('/choices', authorize(keys.myAsset.create), myAssetController.choices);
myAssetRouter.get('/:id', authorize(keys.myAsset.view), myAssetController.get);
myAssetRouter.post('/', authorize(keys.myAsset.create), myAssetController.create);
myAssetRouter.put('/:id', authorize(keys.myAsset.edit), myAssetController.update);
myAssetRouter.delete('/:id', authorize(keys.myAsset.delete), myAssetController.remove);
myAssetRouter.post('/:id/return', authorize(keys.myAsset.create), uploadAssetImage, myAssetController.createReturn);
myAssetRouter.put('/:id/return', authorize(keys.myAsset.edit), uploadAssetImage, myAssetController.updateReturn);
myAssetRouter.delete('/:id/return', authorize(keys.myAsset.delete), myAssetController.removeReturn);

/** /api/assets/requests: everyone's requests; HR manager and Admin approve (with a unit and optional photo) or reject. */
export const assetRequestRouter = Router();
assetRequestRouter.get('/', authorize(keys.assetRequest.view), validateQuery(assetRequestQuerySchema), assetRequestController.list);
assetRequestRouter.get('/choices', authorize(keys.assetRequest.approve), assetRequestController.choices);
assetRequestRouter.get('/choices/:id/items', authorize(keys.assetRequest.approve), assetRequestController.items);
assetRequestRouter.get('/:id', authorize(keys.assetRequest.view), assetRequestController.get);
assetRequestRouter.post('/:id/approve', authorize(keys.assetRequest.approve), uploadAssetImage, assetRequestController.approve);
assetRequestRouter.post('/:id/reject', authorize(keys.assetRequest.approve), assetRequestController.reject);

/** /api/assets/returns: everyone's returns; HR manager and Admin accept or reject. */
export const assetReturnRouter = Router();
assetReturnRouter.get('/', authorize(keys.returnRequest.view), validateQuery(assetReturnQuerySchema), assetReturnController.list);
assetReturnRouter.get('/:id', authorize(keys.returnRequest.view), assetReturnController.get);
assetReturnRouter.post('/:id/approve', authorize(keys.returnRequest.approve), assetReturnController.approve);
assetReturnRouter.post('/:id/reject', authorize(keys.returnRequest.approve), assetReturnController.reject);
