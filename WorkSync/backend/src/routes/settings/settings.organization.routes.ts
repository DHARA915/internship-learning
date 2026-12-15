import { Router } from 'express';
import { orgKey } from '../../permissions/index.js';
import { authorizeBy } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { organizationController as c } from '../../controllers/settings/settings.organization.controller.js';
import { isOrgType, orgBulkDeleteSchema, orgQuerySchema } from '../../validators/settings/settings.organization.validator.js';

/** /api/organization/:type — type is companies | departments | job-positions | job-roles. */
export const organizationRouter = Router();

/** Each page has its own permissions: settings.<company|department|job_position|job_role>.<action>. */
const can = (action: string) => authorizeBy((req) => (isOrgType(String(req.params.type)) ? orgKey(req.params.type as never, action) : undefined));

organizationRouter.get('/:type', can('view'), validateQuery(orgQuerySchema), c.list);
organizationRouter.post('/:type', can('create'), c.create);
organizationRouter.post('/:type/usage', can('delete'), validate(orgBulkDeleteSchema), c.bulkUsage);
organizationRouter.post('/:type/bulk-delete', can('delete'), validate(orgBulkDeleteSchema), c.bulkRemove);
organizationRouter.get('/:type/:id/usage', can('delete'), c.usage);
organizationRouter.put('/:type/:id', can('edit'), c.update);
organizationRouter.delete('/:type/:id', can('delete'), c.remove);
