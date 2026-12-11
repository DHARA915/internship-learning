import { z } from 'zod';

/** A new custom role: a name, an optional description and, optionally, the role it is built on (it inherits that role's permissions). */
export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Enter a role name'),
  description: z.string(),
  parent_role_id: z.string(),
});
export type CreateRoleValues = z.infer<typeof createRoleSchema>;

/** What the role editor saves: the name and description, the scope granted per permission key, and the access per employee field group. */
export const roleEditorSchema = z.object({
  name: z.string().trim().min(2, 'Enter a role name'),
  description: z.string(),
  grants: z.record(z.string(), z.enum(['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'])),
  fields: z.object({ personal: z.enum(['hidden', 'view', 'edit']), sensitive: z.enum(['hidden', 'view', 'edit']) }),
});
export type RoleEditorValues = z.infer<typeof roleEditorSchema>;
