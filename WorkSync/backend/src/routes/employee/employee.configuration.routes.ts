import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { configurationController as c } from '../../controllers/employee/employee.configuration.controller.js';
import { configBulkDeleteSchema, configQuerySchema } from '../../validators/employee/employee.configuration.validator.js';

/**
 * /api/configuration/:type — Employee → Configuration. type is shifts | shift-schedules | rotating-shifts |
 * work-types | rotating-work-types | employee-types | employee-tags | additional-info-fields | disciplinary-action-types.
 */
export const configurationRouter = Router();

configurationRouter.get('/:type', authorize(P.configuration.view), validateQuery(configQuerySchema), c.list);
configurationRouter.post('/:type', authorize(P.configuration.create), c.create);
configurationRouter.post('/:type/bulk-delete', authorize(P.configuration.delete), validate(configBulkDeleteSchema), c.bulkRemove);
configurationRouter.put('/:type/:id', authorize(P.configuration.edit), c.update);
configurationRouter.delete('/:type/:id', authorize(P.configuration.delete), c.remove);
