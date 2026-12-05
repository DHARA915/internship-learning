import { Router } from 'express';
import { configKey } from '../../constants/permissions.js';
import { authorizeBy } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { configurationController as c } from '../../controllers/employee/employee.configuration.controller.js';
import { configBulkDeleteSchema, configQuerySchema, isConfigType } from '../../validators/employee/employee.configuration.validator.js';

/**
 * /api/configuration/:type — Employee → Configuration. type is shifts | shift-schedules | rotating-shifts |
 * work-types | rotating-work-types | employee-types | employee-tags | additional-info-fields | disciplinary-action-types.
 */
export const configurationRouter = Router();

/** Each tab has its own permissions: employee.configuration_<tab>.<action>. */
const can = (action: string) => authorizeBy((req) => (isConfigType(String(req.params.type)) ? configKey(req.params.type as never, action) : undefined));

configurationRouter.get('/:type', can('view'), validateQuery(configQuerySchema), c.list);
configurationRouter.post('/:type', can('create'), c.create);
configurationRouter.post('/:type/bulk-delete', can('delete'), validate(configBulkDeleteSchema), c.bulkRemove);
configurationRouter.put('/:type/:id', can('edit'), c.update);
configurationRouter.delete('/:type/:id', can('delete'), c.remove);
