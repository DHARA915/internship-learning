import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { accountService } from '../../services/access/access.account.service.js';
import { roleService } from '../../services/access/access.role.service.js';
import { auditService } from '../../services/audit/audit.log.service.js';
import { accessService } from '../../services/access/access.service.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import type { AccountQueryInput, AuditQuery, CreateAccountInput, CreateRoleInput, UpdateRoleInput } from '../../validators/access/access.validator.js';

const idParam = (req: Request, label: string) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound(`${label} not found`);
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/accounts, /api/roles and /api/audit-log. */
export const accessController = {
  /** Lists accounts within the viewer's scope. */
  async accounts(req: Request, res: Response) {
    res.json(await accountService.list(await loadAccess(req), res.locals.query as AccountQueryInput));
  },
  /** Employees who can still be given a login (no account yet), for the create-account picker. */
  async candidates(req: Request, res: Response) {
    res.json({ data: await accountService.candidates(await loadAccess(req), (res.locals.query as { search?: string }).search) });
  },
  /** Roles the viewer may assign by hand, for the role picker. */
  async assignableRoles(req: Request, res: Response) {
    res.json({ data: await accountService.assignableRoles(await loadAccess(req)) });
  },
  /** One account's detail. */
  async account(req: Request, res: Response) {
    res.json(await accountService.get(await loadAccess(req), idParam(req, 'Account')));
  },
  /** Creates a login for an employee with a one-time temporary password. */
  async createAccount(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await accountService.create(await actor(req), req.body as CreateAccountInput));
  },
  /** Replaces the account's roles; refused if it would exceed the actor's own permissions. */
  async setRoles(req: Request, res: Response) {
    res.json(await accountService.setRoles(await actor(req), idParam(req, 'Account'), (req.body as { role_ids: number[] }).role_ids));
  },
  /** Issues a new temporary password and signs the account out everywhere. */
  async resetPassword(req: Request, res: Response) {
    res.json(await accountService.resetPassword(await actor(req), idParam(req, 'Account')));
  },
  /** Activates or deactivates the account; keeps at least one active Super Admin. */
  async setActive(req: Request, res: Response) {
    res.json(await accountService.setActive(await actor(req), idParam(req, 'Account'), (req.body as { is_active: boolean }).is_active));
  },
  /** Clears a lockout after too many failed sign-ins. */
  async unlock(req: Request, res: Response) {
    res.json(await accountService.unlock(await actor(req), idParam(req, 'Account')));
  },
  /** Forces every session of the account to sign out. */
  async revokeSessions(req: Request, res: Response) {
    res.json(await accountService.revokeSessions(await actor(req), idParam(req, 'Account')));
  },

  /** Lists roles with their grants and field access, plus the permission catalog for the grid. */
  async roles(req: Request, res: Response) {
    res.json({ data: await roleService.list(await loadAccess(req)), catalog: roleService.catalog() });
  },
  /** Creates a role (optionally built on a parent); refused if it would exceed what the actor holds. */
  async createRole(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await roleService.create(await actor(req), req.body as CreateRoleInput));
  },
  /** Replaces a role's own grants and field access; refused if it would exceed the actor's own permissions. */
  async updateRole(req: Request, res: Response) {
    res.json(await roleService.update(await actor(req), idParam(req, 'Role'), req.body as UpdateRoleInput));
  },
  /** Deletes a role; refused while it is system-defined or still held by accounts or child roles. */
  async removeRole(req: Request, res: Response) {
    res.json(await roleService.remove(await actor(req), idParam(req, 'Role')));
  },

  /** Lists audit log entries. */
  async auditLog(req: Request, res: Response) {
    accessService.require(await loadAccess(req), PERMISSION_KEYS.audit.view);
    res.json(await auditService.list(res.locals.query as AuditQuery));
  },
};
