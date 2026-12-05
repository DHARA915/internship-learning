import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadPolicyFiles } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { policyController as c } from '../../controllers/employee/employee.policy.controller.js';
import { audienceSchema, policyQuerySchema, publishSchema } from '../../validators/employee/employee.policy.validator.js';

/** /api/policies — Employee → Policies & Discipline → Policies. Visibility and publish rules are checked in the service. */
export const policyRouter = Router();

policyRouter.get('/', authorize(P.policy.view), validateQuery(policyQuerySchema), c.list);
policyRouter.post('/', authorize(P.policy.create), c.create);
policyRouter.post('/audience-preview', authorize(P.policy.create, P.policy.edit), validate(audienceSchema), c.previewAudience);
policyRouter.get('/:id', authorize(P.policy.view), c.get);
policyRouter.put('/:id', authorize(P.policy.edit), c.update);
policyRouter.patch('/:id/publish', authorize(P.policy.publish), validate(publishSchema), c.publish);
policyRouter.delete('/:id', authorize(P.policy.delete), c.remove);
policyRouter.post('/:id/attachments', authorize(P.policy.edit), uploadPolicyFiles, c.addAttachments);
policyRouter.delete('/:id/attachments/:attachmentId', authorize(P.policy.edit), c.removeAttachment);
