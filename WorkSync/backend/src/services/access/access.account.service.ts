import { PERMISSION_KEYS } from '../../permissions/index.js';
import { TEMP_PASSWORD_TTL_HOURS } from '../../constants/auth.js';
import { AppError } from '../../utils/AppError.js';
import { generateTemporaryPassword } from '../../utils/password.js';
import { accountRepository } from '../../repositories/access/access.account.repository.js';
import { userRepository } from '../../repositories/auth/auth.user.repository.js';
import { accessService, RANK, rankOfAccess } from './access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { hashPassword } from '../auth/auth.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AccountListItem, AccountWithCan } from '../../types/access/access.account.types.js';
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

/**
 * Why the actor can't give this role, or null when they can. Nobody gives more than they hold, and the HR Manager role (or a role built on it) is given
 * only by the Super Admin, who is also the only one above an HR Manager.
 */
async function giveBlock(actor: ResolvedAccess, role: { id: number; name: string }): Promise<string | null> {
  if (actor.all) return null;
  const target = await accessService.rolesAccess([role.id]);
  if (!accessService.covers(actor, target)) return `You can't assign the ${role.name} role because it has permissions you don't have`;
  return rankOfAccess({ all: target.grantsAll, roles: target.roles }) >= RANK.hrManager ? `Only the Super Admin can give the ${role.name} role` : null;
}

/** Roles must exist, be assignable by hand, and be the actor's to give. */
async function checkAssignable(actor: ResolvedAccess, roleIds: number[]) {
  const roles = await accountRepository.manualRoles(roleIds);
  if (roles.length !== roleIds.length) throw AppError.unprocessable('Please correct the highlighted fields', { role_ids: 'A selected role does not exist or is automatic' });
  for (const row of roles) {
    const block = await giveBlock(actor, row);
    if (block) throw AppError.forbidden(block);
  }
}

/** Loads an account the actor may manage: in scope, not their own, every role it holds is within the actor's reach, and its person is below the actor in HR (the HR ladder). */
async function manageable(actor: Actor, id: number, opts: { allowSelf?: boolean } = {}): Promise<AccountListItem> {
  const account = await accountRepository.findById(id);
  if (!account) throw AppError.notFound(NOT_FOUND);
  if (!opts.allowSelf && account.id === actor.userId) throw AppError.forbidden("You can't change your own account here");
  if (account.employee_id) await accessService.requireReach(actor.access, PERMISSION_KEYS.account.edit, [account.employee_id]);
  else if (accessService.scopeOf(actor.access, PERMISSION_KEYS.account.edit) !== 'all') throw AppError.forbidden();
  if (!accessService.covers(actor.access, await accessService.rolesAccess(account.roles.map((role) => role.id)))) {
    throw AppError.forbidden('This account has permissions you don\'t have, so you can\'t manage it');
  }
  if (account.employee_id) await accessService.assertMayActOn(actor.access, [account.employee_id], 'manage the login of');
  return account;
}

/** The same rules as `manageable` for a whole list: adds `can.manage` to each row, so the page offers only what the server accepts. */
async function withCan(viewer: { userId: number; access: ResolvedAccess }, accounts: AccountListItem[]): Promise<AccountWithCan[]> {
  const { access, userId } = viewer;
  const employeeIds = accounts.flatMap((account) => (account.employee_id ? [account.employee_id] : []));
  await accessService.preloadRanks(employeeIds);
  const reached = await accessService.reaching(access, PERMISSION_KEYS.account.edit, employeeIds);
  const editsAll = accessService.scopeOf(access, PERMISSION_KEYS.account.edit) === 'all';
  const rolesOf = (account: AccountListItem) => account.roles.map((role) => role.id).sort((first, second) => first - second);
  const covered = new Map<string, boolean>();
  for (const account of accounts) {
    const roleSet = rolesOf(account).join();
    if (!covered.has(roleSet)) covered.set(roleSet, access.all || accessService.covers(access, await accessService.rolesAccess(rolesOf(account))));
  }
  return accounts.map((account) => ({
    ...account,
    can: {
      manage: account.id !== userId && covered.get(rolesOf(account).join())!
        && (account.employee_id ? reached.has(account.employee_id) && accessService.mayActOn(access, account.employee_id) : editsAll),
    },
  }));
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
  /** Lists accounts within the viewer's scope, each with whether the viewer may manage it. */
  async list(viewer: { userId: number; access: ResolvedAccess }, queryBuilder: AccountQueryInput) {
    const { rows, total } = await accountRepository.list(queryBuilder, accessService.require(viewer.access, PERMISSION_KEYS.account.view));
    return { data: await withCan(viewer, rows), total, page: queryBuilder.page, per_page: queryBuilder.per_page };
  },

  /** Active employees who have no account yet, for the create-account picker. */
  candidates(access: ResolvedAccess, search?: string) {
    return accountRepository.candidates(accessService.require(access, PERMISSION_KEYS.account.create), search);
  },

  /** Every role given by hand, for the role picker: `assign_block` says why the viewer can't give one. */
  async assignableRoles(access: ResolvedAccess) {
    accessService.require(access, PERMISSION_KEYS.account.view);
    const roles = await accountRepository.manualRoles();
    const out = [];
    for (const row of roles) {
      const block = await giveBlock(access, row);
      out.push({ ...row, assignable: !block, assign_block: block });
    }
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
