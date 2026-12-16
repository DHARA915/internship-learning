import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';
import type { PermissionFilter } from '../types/role.types';

export const SCOPE_LABEL: Record<Scope, string> = {
  own: 'Own',
  direct_reports: 'Direct reports',
  all_reports: 'All reports',
  department: 'Department',
  company: 'Company',
  all: 'Everyone',
};

/** What a permission cell shows, short enough for a narrow column (the full name is in the menu and the tooltip). */
export const SCOPE_SHORT: Record<Scope, string> = {
  own: 'Own', direct_reports: 'Direct', all_reports: 'Team', department: 'Dept', company: 'Company', all: 'All',
};

export const SCOPE_ORDER: Scope[] = ['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'];
export const scopeRank = (scope: Scope | null | undefined) => (scope ? SCOPE_ORDER.indexOf(scope) : -1);

export const FIELD_GROUP_LABEL: Record<FieldGroup, { label: string; help: string }> = {
  personal: { label: 'Personal details', help: 'Date of birth, address, marital status, emergency contact' },
  sensitive: { label: 'Bank details', help: 'Bank account and codes' },
};
export const FIELD_ACCESS_ORDER: FieldAccess[] = ['hidden', 'view', 'edit'];
export const FIELD_ACCESS_LABEL: Record<FieldAccess, string> = { hidden: 'Hidden', view: 'View', edit: 'Edit' };


export const NO_PERMISSION_FILTER: PermissionFilter = { query: '', module: 'all', grantedOnly: false };
