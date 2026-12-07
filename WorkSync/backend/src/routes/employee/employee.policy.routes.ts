import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { uploadPolicyFiles } from '../../middlewares/upload.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { policyController as c } from '../../controllers/employee/employee.policy.controller.js';
import { audienceSchema, policyQuerySchema, publishSchema } from '../../validators/employee/employee.policy.validator.js';

/** /api/policies — Employee → Policies & Discipline → Policies. Visibility and publish rules are checked in the service. */
export const policyRouter = Router();

// Audience preview only reads (POST for its body), so it is registered before the live-update hook.
policyRouter.post('/audience-preview', authorize(P.policy.create, P.policy.edit), validate(audienceSchema), c.previewAudience);

// Live updates: every successful change tells open Policies pages to refetch (each user still sees only their policies).
policyRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.policies));
policyRouter.get('/events', authorize(P.policy.view), liveEvents.stream(LIVE_TOPICS.policies));

policyRouter.get('/', authorize(P.policy.view), validateQuery(policyQuerySchema), c.list);
policyRouter.post('/', authorize(P.policy.create), c.create);
policyRouter.get('/:id', authorize(P.policy.view), c.get);
policyRouter.put('/:id', authorize(P.policy.edit), c.update);
policyRouter.patch('/:id/publish', authorize(P.policy.publish), validate(publishSchema), c.publish);
policyRouter.delete('/:id', authorize(P.policy.delete), c.remove);
policyRouter.post('/:id/attachments', authorize(P.policy.edit), uploadPolicyFiles, c.addAttachments);
policyRouter.delete('/:id/attachments/:attachmentId', authorize(P.policy.edit), c.removeAttachment);
