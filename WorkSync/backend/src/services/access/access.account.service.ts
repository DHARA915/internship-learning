import { PERMISSION_KEYS } from '../../permissions/index.js';
import { TEMP_PASSWORD_TTL_HOURS } from '../../constants/auth.js';
import { AppError } from '../../utils/AppError.js';
import { generateTemporaryPassword } from '../../utils/password.js';
import { accountRepository } from '../../repositories/access/access.account.repository.js';
import { userRepository } from '../../repositories/auth/auth.user.repository.js';
import { accessService } from './access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { hashPassword } from '../auth/auth.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AccountListItem } from '../../types/access/access.account.types.js';
import type { AccountQueryInput, CreateAccountInput } from '../../validators/access/access.validator.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };
const NOT_FOUND = 'Account not found';
const tempExpiry = () => new Date(Date.now() + TEMP_PASSWORD_TTL_HOURS * 3600_000);

/** Username suggestion: the email's local part (or the badge ID), made unique with a number. */
async function suggestUsername(email: string | null, badge: string | null, fallback: string): Promise<string> {
  const base = ((email?.split('@')[0] ?? badge ?? fallback).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 45)) || 'user';
  const stem = base.length >= 3 ? base : `${base}user`;
  for (let index = 0; index < 100; index++) {
    const candidate = index ? `${stem}${index + 1}` : stem;
    if (!(await accountRepository.usernameTaken(candidate))) return candidate;
  }
  throw AppError.conflict('Could not pick a free username. Please enter one.');
}

/** Roles must exist, be assignable by hand, and not give more than the actor holds. */
async function checkAssignable(actor: ResolvedAccess, roleIds: number[]) {
  const roles = await accountRepository.manualRoles(roleIds);
  if (roles.length !== roleIds.length) throw AppError.unprocessable('Please correct the highlighted fields', { role_ids: 'A selected role does not exist or is automatic' });
  for (const row of roles) {
    if (!accessService.covers(actor, await accessService.rolesAccess([row.id]))) {
      throw AppError.forbidden(`You can't assign the ${row.name} role because it has permissions you don't have`);
    }
  }
}

/** Loads an account the actor may manage: in scope, not their own, and every role it holds is within the actor's reach. */
async function manageable(actor: Actor, id: number, opts: { allowSelf?: boolean } = {}): Promise<AccountListItem> {
  const account = await accountRepository.findById(id);
  if (!account) throw AppError.notFound(NOT_FOUND);
  if (!opts.allowSelf && account.id === actor.userId) throw AppError.forbidden("You can't change your own account here");
  if (account.employee_id) await accessService.requireReach(actor.access, PERMISSION_KEYS.account.edit, [account.employee_id]);
  else if (accessService.scopeOf(actor.access, PERMISSION_KEYS.account.edit) !== 'all') throw AppError.forbidden();
  if (!accessService.covers(actor.access, await accessService.rolesAccess(account.roles.map((role) => role.id)))) {
    throw AppError.forbidden('This account has permissions you don\'t have, so you can\'t manage it');
  }
  return account;
}

/** Keeps at least one active Super Admin. */
async function keepOneSuperAdmin(account: AccountListItem, removing: boolean) {
  const isSuper = account.is_active && account.roles.some((role) => role.key === 'super_admin');
  if (isSuper && removing && (await accountRepository.otherActiveSuperAdmins(account.id)) === 0) {
    throw AppError.unprocessable('At least one active Super Admin is required');
  }
}

/** Accounts → Accounts: logins for employees (one account per employee), roles, lockouts and sessions. */
export const accountService = {
  /** Lists accounts within the viewer's scope. */
  async list(access: ResolvedAccess, queryBuilder: AccountQueryInput) {
    const { rows, total } = await accountRepository.list(queryBuilder, accessService.require(access, PERMISSION_KEYS.account.view));
    return { data: rows, total, page: queryBuilder.page, per_page: queryBuilder.per_page };
  },

  /** Active employees who have no account yet, for the create-account picker. */
  candidates(access: ResolvedAccess, search?: string) {
    return accountRepository.candidates(accessService.require(access, PERMISSION_KEYS.account.create), search);
  },

  /** Roles the actor may assign by hand, for the role picker. */
  async assignableRoles(access: ResolvedAccess) {
    accessService.require(access, PERMISSION_KEYS.account.view);
    const roles = await accountRepository.manualRoles();
    const out = [];
    for (const row of roles) out.push({ ...row, assignable: accessService.covers(access, await accessService.rolesAccess([row.id])) });
    return out;
  },

  /** One account, if it is within the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const account = await accountRepository.findById(id);
    if (!account) throw AppError.notFound(NOT_FOUND);
    if (account.employee_id) await accessService.requireReach(access, PERMISSION_KEYS.account.view, [account.employee_id]);
    else if (accessService.scopeOf(access, PERMISSION_KEYS.account.view) !== 'all') throw AppError.notFound(NOT_FOUND);
    return account;
  },

  /** Creates a login with a one-time temporary password (shown once, valid 72 h, must be changed at first sign-in). */
  async create(actor: Actor, input: CreateAccountInput) {
    await accessService.requireReach(actor.access, PERMISSION_KEYS.account.create, [input.employee_id]);
    const employee = await accountRepository.employee(input.employee_id);
    if (!employee) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'Employee not found' });
    if (!employee.is_active) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'This employee is archived' });
    await checkAssignable(actor.access, input.role_ids);
    const username = input.username ?? await suggestUsername(employee.email, employee.badge_id, employee.name);
    if (input.username && (await accountRepository.usernameTaken(username))) {
      throw AppError.conflict('Username already exists', { username: 'Username already exists' });
    }
    const temporaryPassword = generateTemporaryPassword();
    const id = await accountRepository.create({
      username, email: employee.email, full_name: employee.name, employee_id: employee.id,
      password_hash: await hashPassword(temporaryPassword), temp_password_expires_at: tempExpiry(),
    }, input.role_ids, actor.userId);
    accessService.forgetRanks();
    await auditService.record({ actorId: actor.userId, action: 'account.created', targetType: 'user', targetId: id, ip: actor.ip, details: { employee_id: employee.id, role_ids: input.role_ids } });
    return { account: (await accountRepository.findById(id))!, temporary_password: temporaryPassword, expires_in_hours: TEMP_PASSWORD_TTL_HOURS };
  },

  /** Replaces the account's roles; keeps at least one active Super Admin and refuses roles the actor can't cover. */
  async setRoles(actor: Actor, id: number, roleIds: number[]) {
    const account = await manageable(actor, id);
    await checkAssignable(actor.access, roleIds);
    const superRole = account.roles.find((role) => role.key === 'super_admin');
    await keepOneSuperAdmin(account, !!superRole && !roleIds.includes(superRole.id));
    await accountRepository.setRoles(id, roleIds, actor.userId);
    accessService.forgetRanks();
    await auditService.record({ actorId: actor.userId, action: 'account.roles_changed', targetType: 'user', targetId: id, ip: actor.ip,
      details: { before: account.roles.map((role) => role.key), after_ids: roleIds } });
    return (await accountRepository.findById(id))!;
  },

  /** New temporary password; the user is signed out everywhere and must choose a new password. */
  async resetPassword(actor: Actor, id: number) {
    await manageable(actor, id);
    const temporaryPassword = generateTemporaryPassword();
    await userRepository.setPassword(id, await hashPassword(temporaryPassword), { mustChange: true, tempExpiresAt: tempExpiry() });
    await auditService.record({ actorId: actor.userId, action: 'account.password_reset', targetType: 'user', targetId: id, ip: actor.ip });
    return { temporary_password: temporaryPassword, expires_in_hours: TEMP_PASSWORD_TTL_HOURS };
  },

  /** Activates or deactivates the account; keeps at least one active Super Admin and refuses activating a login for an archived employee. */
  async setActive(actor: Actor, id: number, isActive: boolean) {
    const account = await manageable(actor, id);
    if (!isActive) await keepOneSuperAdmin(account, true);
    if (isActive && account.employee_id) {
      const employee = await accountRepository.employee(account.employee_id);
      if (employee && !employee.is_active) throw AppError.unprocessable('This employee is archived. Restore the employee first.');
    }
    await accountRepository.setActive(id, isActive);
    await auditService.record({ actorId: actor.userId, action: isActive ? 'account.activated' : 'account.deactivated', targetType: 'user', targetId: id, ip: actor.ip });
    return (await accountRepository.findById(id))!;
  },

  /** Clears a lockout after too many failed sign-ins. */
  async unlock(actor: Actor, id: number) {
    await manageable(actor, id);
    await accountRepository.unlock(id);
    await auditService.record({ actorId: actor.userId, action: 'account.unlocked', targetType: 'user', targetId: id, ip: actor.ip });
    return (await accountRepository.findById(id))!;
  },

  /** Forces every active session of the account to sign out. */
  async revokeSessions(actor: Actor, id: number) {
    await manageable(actor, id);
    await userRepository.bumpSessionVersion(id);
    await auditService.record({ actorId: actor.userId, action: 'account.sessions_revoked', targetType: 'user', targetId: id, ip: actor.ip });
    return { revoked: true };
  },
};
