import { z } from 'zod';
import { FIELD_ACCESS, FIELD_GROUPS, SCOPES } from '../../constants/permissions.js';

const id = z.coerce.number().int().positive();
/** One hand-picked role at most (Employee / Reporting Manager are automatic); [] = Employee only. */
const roleIds = z.array(id).transform((ids) => [...new Set(ids)]).refine((ids) => ids.length <= 1, 'A login can have only one role');

export const accountQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive', 'locked']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export const candidateQuerySchema = z.object({ search: z.string().trim().max(100).optional() });

export const createAccountSchema = z.object({
  employee_id: id,
  username: z.string().trim().regex(/^[A-Za-z0-9._@-]{3,50}$/, 'Use 3–50 letters, digits, dots, dashes, underscores or @').optional().or(z.literal('').transform(() => undefined)),
  role_ids: roleIds.default([]),
});

export const setRolesSchema = z.object({ role_ids: roleIds });
export const setActiveSchema = z.object({ is_active: z.boolean() });

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Enter a role name').max(100),
  description: z.string().trim().max(255).optional().transform((value) => value || null),
  parent_role_id: id.nullable().optional().transform((value) => value ?? null),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2, 'Enter a role name').max(100),
  description: z.string().trim().max(255).nullable().optional().transform((value) => value || null),
  grants: z.array(z.object({ key: z.string().max(100), scope: z.enum(SCOPES) })).max(500),
  fields: z.object(Object.fromEntries(FIELD_GROUPS.map((group) => [group, z.enum(FIELD_ACCESS)])) as Record<(typeof FIELD_GROUPS)[number], z.ZodEnum<{ hidden: 'hidden'; view: 'view'; edit: 'edit' }>>),
});

export const auditQuerySchema = z.object({
  action: z.string().max(60).optional(),
  target_type: z.string().max(40).optional(),
  target_id: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type AccountQueryInput = z.infer<typeof accountQuerySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
