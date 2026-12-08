import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { formatDateTime } from '@/utils/date';
import type { Account } from '../types/account.types';

export const ACCOUNT_PRIMARY_COLUMN: DataTableColumn<Account> = {
  key: 'full_name', header: 'Employee', width: 240, text: (account) => account.full_name,
  cell: (account) => (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar size="sm" src={account.photo_url} alt={account.full_name} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{account.full_name}{account.badge_id && <span className="text-muted-foreground"> ({account.badge_id})</span>}</span>
        {account.job_position && <span className="block truncate text-[11px] text-muted-foreground">{account.job_position}</span>}
      </span>
    </span>
  ),
};

export const ACCOUNT_COLUMNS: DataTableColumn<Account>[] = [
  { key: 'username', header: 'Username', width: 150, text: (account) => account.username },
  { key: 'email', header: 'Work email', width: 200, text: (account) => account.email },
  {
    // Hand-picked role, then the automatic Reporting Manager (while someone reports to them). Everyone also has
    // Employee: its badge shows only when there is nothing else (the tooltip lists all). Badges stack so none is cut off.
    key: 'roles', header: 'Roles', width: 200,
    text: (account) => [...account.roles.map((role) => role.name), ...(account.is_reporting_manager ? ['Reporting Manager'] : []), 'Employee'].join(', '),
    cell: (account) => (
      <span className="flex flex-col items-start gap-1 py-1">
        {account.roles.map((role) => <Badge key={role.id} tone="primary">{role.name}</Badge>)}
        {account.is_reporting_manager && <Badge title="Automatic: employees report to them">Reporting Manager</Badge>}
        {!account.roles.length && !account.is_reporting_manager && <Badge title="Automatic: every account">Employee</Badge>}
      </span>
    ),
  },
  {
    key: 'status', header: 'Status', width: 170, text: (account) => (account.is_active ? 'Active' : 'Inactive'),
    cell: (account) => (
      <span className="flex flex-wrap gap-1">
        <Badge tone={account.is_active ? 'success' : 'danger'}>{account.is_active ? 'Active' : 'Inactive'}</Badge>
        {account.locked && <Badge tone="danger">Locked</Badge>}
        {account.must_change_password && <Badge>Password change pending</Badge>}
      </span>
    ),
  },
  { key: 'last_login_at', header: 'Last sign-in', width: 190, text: (account) => (account.last_login_at ? formatDateTime(account.last_login_at) : 'Never') },
];
