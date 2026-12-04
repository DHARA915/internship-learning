import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { organizationController as c } from '../../controllers/settings/settings.organization.controller.js';
import { orgBulkDeleteSchema, orgQuerySchema } from '../../validators/settings/settings.organization.validator.js';

/** /api/organization/:type — type is companies | departments | job-positions | job-roles. */
export const organizationRouter = Router();

organizationRouter.get('/:type', authorize(P.organization.view), validateQuery(orgQuerySchema), c.list);
organizationRouter.post('/:type', authorize(P.organization.create), c.create);
organizationRouter.post('/:type/bulk-delete', authorize(P.organization.delete), validate(orgBulkDeleteSchema), c.bulkRemove);
organizationRouter.put('/:type/:id', authorize(P.organization.edit), c.update);
organizationRouter.delete('/:type/:id', authorize(P.organization.delete), c.remove);
