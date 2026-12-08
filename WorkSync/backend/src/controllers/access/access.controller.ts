import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { accountService } from '../../services/access/access.account.service.js';
import { roleService } from '../../services/access/access.role.service.js';
import { auditService } from '../../services/audit/audit.log.service.js';
import { accessService } from '../../services/access/access.service.js';
import { PERMISSION_KEYS } from '../../constants/permissions.js';
import type { AccountQueryInput, AuditQuery, CreateAccountInput, CreateRoleInput, UpdateRoleInput } from '../../validators/access/access.validator.js';

const idParam = (req: Request, label: string) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound(`${label} not found`);
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/accounts, /api/roles and /api/audit-log. */
export const accessController = {
  async accounts(req: Request, res: Response) {
    res.json(await accountService.list(await loadAccess(req), res.locals.query as AccountQueryInput));
  },
  async candidates(req: Request, res: Response) {
    res.json({ data: await accountService.candidates(await loadAccess(req), (res.locals.query as { search?: string }).search) });
  },
  async assignableRoles(req: Request, res: Response) {
    res.json({ data: await accountService.assignableRoles(await loadAccess(req)) });
  },
  async account(req: Request, res: Response) {
    res.json(await accountService.get(await loadAccess(req), idParam(req, 'Account')));
  },
  async createAccount(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await accountService.create(await actor(req), req.body as CreateAccountInput));
  },
  async setRoles(req: Request, res: Response) {
    res.json(await accountService.setRoles(await actor(req), idParam(req, 'Account'), (req.body as { role_ids: number[] }).role_ids));
  },
  async resetPassword(req: Request, res: Response) {
    res.json(await accountService.resetPassword(await actor(req), idParam(req, 'Account')));
  },
  async setActive(req: Request, res: Response) {
    res.json(await accountService.setActive(await actor(req), idParam(req, 'Account'), (req.body as { is_active: boolean }).is_active));
  },
  async unlock(req: Request, res: Response) {
    res.json(await accountService.unlock(await actor(req), idParam(req, 'Account')));
  },
  async revokeSessions(req: Request, res: Response) {
    res.json(await accountService.revokeSessions(await actor(req), idParam(req, 'Account')));
  },

  async roles(req: Request, res: Response) {
    res.json({ data: await roleService.list(await loadAccess(req)), catalog: roleService.catalog() });
  },
  async createRole(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await roleService.create(await actor(req), req.body as CreateRoleInput));
  },
  async updateRole(req: Request, res: Response) {
    res.json(await roleService.update(await actor(req), idParam(req, 'Role'), req.body as UpdateRoleInput));
  },
  async removeRole(req: Request, res: Response) {
    res.json(await roleService.remove(await actor(req), idParam(req, 'Role')));
  },

  async auditLog(req: Request, res: Response) {
    accessService.require(await loadAccess(req), PERMISSION_KEYS.audit.view);
    res.json(await auditService.list(res.locals.query as AuditQuery));
  },
};
