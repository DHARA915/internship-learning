import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';

export const SCOPE_LABEL: Record<Scope, string> = {
  own: 'Own',
  direct_reports: 'Direct reports',
  all_reports: 'All reports',
  department: 'Department',
  company: 'Company',
  all: 'Everyone',
};

export const SCOPE_ORDER: Scope[] = ['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'];
export const scopeRank = (scope: Scope | null | undefined) => (scope ? SCOPE_ORDER.indexOf(scope) : -1);

export const FIELD_GROUP_LABEL: Record<FieldGroup, { label: string; help: string }> = {
  personal: { label: 'Personal details', help: 'Date of birth, address, marital status, emergency contact' },
  sensitive: { label: 'Bank details', help: 'Bank account and codes' },
};
export const FIELD_ACCESS_ORDER: FieldAccess[] = ['hidden', 'view', 'edit'];
export const FIELD_ACCESS_LABEL: Record<FieldAccess, string> = { hidden: 'Hidden', view: 'View', edit: 'Edit' };

export const ACTION_LABEL: Record<string, string> = {
  view: 'View', create: 'Create', edit: 'Edit', archive: 'Archive', delete: 'Delete', export: 'Export',
  approve: 'Approve / Reject', publish: 'Publish', upload: 'Upload', login_block: 'Block login',
};
export const MODULE_LABEL: Record<string, string> = { employee: 'Employee', payroll: 'Payroll', settings: 'Settings', access: 'Access control' };
