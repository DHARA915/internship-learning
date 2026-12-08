import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { formatDateTime } from '@/utils/date';
import type { Account } from '../types/account.types';

export const ACCOUNT_PRIMARY_COLUMN: DataTableColumn<Account> = {
  key: 'full_name', header: 'Employee', width: 240, text: (a) => a.full_name,
  cell: (a) => (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar size="sm" src={a.photo_url} alt={a.full_name} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{a.full_name}{a.badge_id && <span className="text-muted-foreground"> ({a.badge_id})</span>}</span>
        {a.job_position && <span className="block truncate text-[11px] text-muted-foreground">{a.job_position}</span>}
      </span>
    </span>
  ),
};

export const ACCOUNT_COLUMNS: DataTableColumn<Account>[] = [
  { key: 'username', header: 'Username', width: 150, text: (a) => a.username },
  { key: 'email', header: 'Work email', width: 200, text: (a) => a.email },
  {
    // Hand-picked role, then the automatic Reporting Manager (while someone reports to them). Everyone also has
    // Employee: its badge shows only when there is nothing else (the tooltip lists all). Badges stack so none is cut off.
    key: 'roles', header: 'Roles', width: 200,
    text: (a) => [...a.roles.map((role) => role.name), ...(a.is_reporting_manager ? ['Reporting Manager'] : []), 'Employee'].join(', '),
    cell: (a) => (
      <span className="flex flex-col items-start gap-1 py-1">
        {a.roles.map((role) => <Badge key={role.id} tone="primary">{role.name}</Badge>)}
        {a.is_reporting_manager && <Badge title="Automatic: employees report to them">Reporting Manager</Badge>}
        {!a.roles.length && !a.is_reporting_manager && <Badge title="Automatic: every account">Employee</Badge>}
      </span>
    ),
  },
  {
    key: 'status', header: 'Status', width: 170, text: (a) => (a.is_active ? 'Active' : 'Inactive'),
    cell: (a) => (
      <span className="flex flex-wrap gap-1">
        <Badge tone={a.is_active ? 'success' : 'danger'}>{a.is_active ? 'Active' : 'Inactive'}</Badge>
        {a.locked && <Badge tone="danger">Locked</Badge>}
        {a.must_change_password && <Badge>Password change pending</Badge>}
      </span>
    ),
  },
  { key: 'last_login_at', header: 'Last sign-in', width: 190, text: (a) => (a.last_login_at ? formatDateTime(a.last_login_at) : 'Never') },
];
