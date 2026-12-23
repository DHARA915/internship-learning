import { ACTIONS, FEATURES, FIELD_GROUPS, MODULES, PERMISSION_KEYS, SCOPES, type FieldAccess, type FieldGroup, type Scope } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { roleRepository, type RoleRow } from '../../repositories/access/access.role.repository.js';
import { accessService } from './access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import type { ResolvedAccess, RolesAccess } from '../../types/access/access.types.js';
import type { CreateRoleInput, UpdateRoleInput } from '../../validators/access/access.validator.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };
const NOT_FOUND = 'Role not found';
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'r_$1').slice(0, 40) || 'role';

/** Why the actor can't edit this role, or null when they can. */
async function editBlock(actor: ResolvedAccess, role: RoleRow): Promise<string | null> {
  if (!accessService.can(actor, PERMISSION_KEYS.role.edit)) return "You don't have permission to edit roles";
  if (role.grants_all) return 'Super Admin always has every permission';
  if (!actor.all && actor.roles.some((currentRole) => currentRole.id === role.id)) return "You can't change a role you hold (including roles yours inherit from)";
  return null;
}

/** Settings → Roles & Permissions: the roles catalog, their grants and field access, and who may edit which role. */
export const roleService = {
  /** Feature × action catalog for the permission grid, with module and action labels (all from the permission registry). */
  catalog() {
    return { modules: MODULES, actions: ACTIONS, features: FEATURES, scopes: SCOPES, field_groups: FIELD_GROUPS };
  },

  /** Lists every role with its own grants, field access and whether the viewer may edit it (`edit_block` names why not). */
  async list(access: ResolvedAccess) {
    accessService.require(access, PERMISSION_KEYS.role.view);
    const [roles, { grants, fields }] = await Promise.all([roleRepository.list(), roleRepository.grantsByRole()]);
    return Promise.all(roles.map(async (role) => ({
      ...role,
      grants: Object.fromEntries(grants.filter((grant) => grant.role_id === role.id).map((grant) => [grant.key, grant.scope])) as Record<string, Scope>,
      fields: Object.fromEntries(FIELD_GROUPS.map((group) => [group, fields.find((field) => field.role_id === role.id && field.field_group === group)?.access ?? 'hidden'])) as Record<FieldGroup, FieldAccess>,
      edit_block: await editBlock(access, role),
    })));
  },

  /** Creates a role, optionally inheriting from a parent; refused if the parent grants more than the actor holds. */
  async create(actor: Actor, input: CreateRoleInput) {
    accessService.require(actor.access, PERMISSION_KEYS.role.edit);
    if (input.parent_role_id) {
      const parent = await roleRepository.findById(input.parent_role_id);
      if (!parent) throw AppError.unprocessable('Please correct the highlighted fields', { parent_role_id: 'Role not found' });
      if (!accessService.covers(actor.access, await accessService.rolesAccess([parent.id]))) {
        throw AppError.forbidden(`You can't build on ${parent.name} because it has permissions you don't have`);
      }
    }
    let key = slug(input.name);
    const existing = new Set((await roleRepository.list()).map((roleRow) => roleRow.key));
    for (let index = 2; existing.has(key); index++) key = `${slug(input.name)}_${index}`;
    const id = await roleRepository.create({ key, name: input.name, description: input.description, parent_role_id: input.parent_role_id });
    await auditService.record({ actorId: actor.userId, action: 'role.created', targetType: 'role', targetId: id, ip: actor.ip, details: { name: input.name } });
    return (await this.list(actor.access)).find((row) => row.id === id)!;
  },

  /** Replaces a role's own grants and field access. The result must not exceed what the actor holds. */
  async update(actor: Actor, id: number, input: UpdateRoleInput) {
    const role = await roleRepository.findById(id);
    if (!role) throw AppError.notFound(NOT_FOUND);
    const block = await editBlock(actor.access, role);
    if (block) throw AppError.forbidden(block);
    if (role.is_system && input.name !== role.name) {
      throw AppError.unprocessable('Please correct the highlighted fields', { name: 'System roles keep their name' });
    }

    const keys = [...new Set(input.grants.map((grant) => grant.key))];
    const perms = await roleRepository.permissionIds(keys);
    if (perms.length !== keys.length) throw AppError.unprocessable('Unknown permission in the list');
    const permId = Object.fromEntries(perms.map((perm) => [perm.key, perm.id]));

    // Effective result: what the parent chain gives, with the role's own choices in its place (see `rolesAccess`).
    const inherited = role.parent_role_id ? await accessService.rolesAccess([role.parent_role_id]) : null;
    const after: RolesAccess = { grantsAll: false, roles: [], grants: { ...(inherited?.grants ?? {}) }, fields: { ...(inherited?.fields ?? { personal: 'hidden', sensitive: 'hidden' }) } };
    for (const grant of input.grants) after.grants[grant.key] = grant.scope;
    for (const fieldGroup of FIELD_GROUPS) if (input.fields[fieldGroup] !== 'hidden') after.fields[fieldGroup] = input.fields[fieldGroup];
    if (!accessService.covers(actor.access, after)) throw AppError.forbidden("You can't give a role permissions or scopes you don't have yourself");

    await roleRepository.update(id, { name: input.name, description: input.description },
      input.grants.map((grant) => ({ permission_id: permId[grant.key]!, scope: grant.scope })),
      FIELD_GROUPS.map((group) => ({ field_group: group, access: input.fields[group] })));
    await auditService.record({ actorId: actor.userId, action: 'role.updated', targetType: 'role', targetId: id, ip: actor.ip,
      details: { grants: input.grants.length, fields: input.fields } });
    return (await this.list(actor.access)).find((row) => row.id === id)!;
  },

  /** Deletes a role; refused if it is system-defined or still held by any account or child role. */
  async remove(actor: Actor, id: number) {
    const role = await roleRepository.findById(id);
    if (!role) throw AppError.notFound(NOT_FOUND);
    if (role.is_system) throw AppError.forbidden('System roles cannot be deleted');
    const block = await editBlock(actor.access, role);
    if (block) throw AppError.forbidden(block);
    if (await roleRepository.hasUsersOrChildren(id)) throw AppError.conflict('This role is still in use, so it can\'t be deleted. Remove it from every account and child role first.');
    await roleRepository.remove(id);
    await auditService.record({ actorId: actor.userId, action: 'role.deleted', targetType: 'role', targetId: id, ip: actor.ip, details: { name: role.name } });
    return { deleted: 1 };
  },
};
