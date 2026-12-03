import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { sensitiveLimiter } from '../../middlewares/rateLimiter.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { accessController as c } from '../../controllers/access/access.controller.js';
import {
  accountQuerySchema, auditQuerySchema, candidateQuerySchema, createAccountSchema, createRoleSchema, setActiveSchema, setRolesSchema, updateRoleSchema,
} from '../../validators/access/access.validator.js';

/** /api/accounts — login accounts (mounted behind a session). Record scope and role rules are checked in the service. */
export const accountRouter = Router();
accountRouter.get('/', authorize(P.account.view), validateQuery(accountQuerySchema), c.accounts);
accountRouter.get('/candidates', authorize(P.account.create), validateQuery(candidateQuerySchema), c.candidates);
accountRouter.get('/roles', authorize(P.account.view), c.assignableRoles);
accountRouter.get('/:id', authorize(P.account.view), c.account);
accountRouter.post('/', authorize(P.account.create), sensitiveLimiter, validate(createAccountSchema), c.createAccount);
accountRouter.put('/:id/roles', authorize(P.account.edit), validate(setRolesSchema), c.setRoles);
accountRouter.post('/:id/reset-password', authorize(P.account.edit), sensitiveLimiter, c.resetPassword);
accountRouter.patch('/:id/status', authorize(P.account.edit), validate(setActiveSchema), c.setActive);
accountRouter.post('/:id/unlock', authorize(P.account.edit), c.unlock);
accountRouter.post('/:id/revoke-sessions', authorize(P.account.edit), c.revokeSessions);

/** /api/roles — Roles & Permissions. */
export const roleRouter = Router();
roleRouter.get('/', authorize(P.role.view), c.roles);
roleRouter.post('/', authorize(P.role.edit), validate(createRoleSchema), c.createRole);
roleRouter.put('/:id', authorize(P.role.edit), validate(updateRoleSchema), c.updateRole);
roleRouter.delete('/:id', authorize(P.role.edit), c.removeRole);

/** /api/audit-log */
export const auditRouter = Router();
auditRouter.get('/', authorize(P.audit.view), validateQuery(auditQuerySchema), c.auditLog);
