import type { AutoRule, FieldAccess, FieldGroup, SystemRoleKey } from './permission.types.js';

/** A system role without its grants (each module file says what the role gets in that module). */
export interface SystemRoleBase {
  key: SystemRoleKey;
  name: string;
  description: string;
  /** The role this one builds on; it lists only what it adds to the parent. */
  parent?: SystemRoleKey;
  autoRule?: AutoRule;
  grantsAll?: boolean;
  fields: Record<FieldGroup, FieldAccess>;
}

/** The five system roles, parent before child. */
export const SYSTEM_ROLE_BASES: SystemRoleBase[] = [
  {
    key: 'super_admin', name: 'Super Admin', grantsAll: true,
    description: 'Every permission on every record, including roles and login accounts.',
    fields: { personal: 'edit', sensitive: 'edit' },
  },
  {
    key: 'employee', name: 'Employee', autoRule: 'all_users',
    description: 'Every account. Own profile, own requests, own schedule, policies and FAQ.',
    fields: { personal: 'hidden', sensitive: 'hidden' },
  },
  {
    key: 'reporting_manager', name: 'Reporting Manager', parent: 'employee', autoRule: 'has_direct_reports',
    description: 'Anyone with direct reports. Sees the team, approves the team’s requests and handles the team’s disciplinary actions.',
    fields: { personal: 'hidden', sensitive: 'hidden' },
  },
  {
    key: 'hr_executive', name: 'HR Executive', parent: 'employee',
    description: 'HR staff. Creates and edits employees, handles requests, documents and schedules.',
    fields: { personal: 'edit', sensitive: 'edit' },
  },
  {
    key: 'hr_manager', name: 'HR Manager', parent: 'hr_executive',
    description: 'Head of HR. Everything in HR, including deletes, Configuration and roles.',
    fields: { personal: 'edit', sensitive: 'edit' },
  },
];
