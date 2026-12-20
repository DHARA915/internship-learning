import { useState } from 'react';
import { toast } from 'sonner';
import { Ban, CircleCheck, EllipsisVertical, KeyRound, LogOut, ShieldCheck, Unlock } from 'lucide-react';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAccountMutations, useAccounts, useAssignableRoles } from '@/hooks/queries/settings/useAccounts';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { Pagination } from '@/components/common/Pagination';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ACCOUNT_COLUMNS, ACCOUNT_PRIMARY_COLUMN } from '../constants/columns';
import { CreateAccountDialog } from '../components/CreateAccountDialog';
import { EditRolesDialog } from '../components/EditRolesDialog';
import { TemporaryPasswordDialog } from '../components/TemporaryPasswordDialog';
import type { Account, AccountStatus, TemporaryPassword } from '../types/account.types';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'settings.users';

/** The status chips above the list (the same words as the account's status). */
const STATUS_CHIPS: QuickFilter[] = [
  { key: 'status', value: 'active', label: 'Active', dot: 'bg-online' },
  { key: 'status', value: 'inactive', label: 'Inactive', dot: 'bg-offline' },
  { key: 'status', value: 'locked', label: 'Locked', dot: 'bg-warning' },
];

type Confirm = { kind: 'reset' | 'deactivate' | 'activate' | 'revoke'; account: Account } | null;

const CONFIRM_TEXT: Record<NonNullable<Confirm>['kind'], { label: string; message: (name: string) => string }> = {
  reset: { label: 'Reset password', message: (name) => `Give ${name} a new temporary password? Their current password stops working and they are signed out everywhere.` },
  deactivate: { label: 'Deactivate', message: (name) => `Deactivate ${name}'s login? They are signed out and can't sign in until it is activated again.` },
  activate: { label: 'Activate', message: (name) => `Activate ${name}'s login so they can sign in again?` },
  revoke: { label: 'Sign out everywhere', message: (name) => `Sign ${name} out on every device? Their password stays the same.` },
};

/** Settings → Users & logins: who can sign in, with which roles. HR creates logins; there is no email step yet. */
export default function UserListPage() {
  const { can } = usePermission();
  const { data: session } = useCurrentUser();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const [status, setStatus] = useListValue<AccountStatus | ''>(LIST_KEY, 'status', '');
  const [page, setPage] = useListValue<number>(LIST_KEY, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(LIST_KEY, 'perPage', 20);
  const list = useAccounts({ search: search || undefined, status: status || undefined, page, per_page: perPage });
  const canEdit = can(P.account.edit);
  const { data: roles = [] } = useAssignableRoles(canEdit);
  const mutations = useAccountMutations();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [temp, setTemp] = useState<(TemporaryPassword & { username: string; name: string }) | null>(null);

  // Same rules as the server: never your own login, and never one holding roles you couldn't grant.
  const assignable = new Set(roles.filter((role) => role.assignable).map((role) => role.id));
  const manageable = (account: Account) => canEdit && account.id !== session?.user.id && account.roles.every((role) => assignable.has(role.id));

  const done = (msg: string) => ({ onSuccess: () => { toast.success(msg); setConfirm(null); }, onError: (error: Error) => { toast.error(error.message); setConfirm(null); } });
  const runConfirm = () => {
    if (!confirm) return;
    const { kind, account: account } = confirm;
    if (kind === 'reset') mutations.resetPassword.mutate(account.id, {
      onSuccess: (res) => { setConfirm(null); setTemp({ ...res, username: account.username, name: account.full_name }); },
      onError: (error) => { toast.error(error.message); setConfirm(null); },
    });
    else if (kind === 'revoke') mutations.revokeSessions.mutate(account.id, done(`${account.full_name} was signed out everywhere.`));
    else mutations.setActive.mutate({ id: account.id, isActive: kind === 'activate' }, done(kind === 'activate' ? 'Login activated.' : 'Login deactivated.'));
  };
  const busy = mutations.resetPassword.isPending || mutations.revokeSessions.isPending || mutations.setActive.isPending;

  const rowActions = canEdit ? (account: Account) => !manageable(account) ? (
    <span className="px-2 text-[11px] text-muted-foreground" title={account.id === session?.user.id ? 'Use Change password for your own login' : 'This login has permissions you don’t have'}>—</span>
  ) : (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Actions for ${account.full_name}`}
        className="grid size-7 place-items-center rounded-md bg-surface-icon text-text-icon hover:bg-accent hover:text-primary data-[state=open]:text-primary">
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => setEditing(account)}><ShieldCheck className="size-3.5" /> Edit roles</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setConfirm({ kind: 'reset', account: account })}><KeyRound className="size-3.5" /> Reset password</DropdownMenuItem>
        {account.locked && <DropdownMenuItem onSelect={() => mutations.unlock.mutate(account.id, done('Login unlocked.'))}><Unlock className="size-3.5" /> Unlock</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => setConfirm({ kind: 'revoke', account: account })}><LogOut className="size-3.5" /> Sign out everywhere</DropdownMenuItem>
        <DropdownMenuSeparator />
        {account.is_active
          ? <DropdownMenuItem tone="danger" onSelect={() => setConfirm({ kind: 'deactivate', account: account })}><Ban className="size-3.5" /> Deactivate</DropdownMenuItem>
          : <DropdownMenuItem onSelect={() => setConfirm({ kind: 'activate', account: account })}><CircleCheck className="size-3.5" /> Activate</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : undefined;

  const rows = list.data?.data ?? [];
  return (
    <ListPage<Account>
      title="Users & logins" summary={<p className="-mt-4 mb-4 text-xs text-muted-foreground">Who can sign in to WorkSync and which roles they hold.</p>}
      searchText={searchText} onSearch={(value) => { setSearchText(value); setPage(1); }} searchPlaceholder="Search name, username, email"
      createLabel="Create login" onCreate={can(P.account.create) ? () => setCreating(true) : undefined}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ status }} onToggle={(_key, value) => { setStatus(status === value ? '' : (value as AccountStatus)); setPage(1); }} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={ACCOUNT_PRIMARY_COLUMN} columns={ACCOUNT_COLUMNS} rowAccent={(account) => STATE_LOOK[account.locked ? 'rejected' : account.is_active ? 'confirmed' : 'none'].edge} emptyTitle="No logins found" rowActions={rowActions} actionsWidth={rowActions ? 64 : undefined}
      pagination={!!list.data?.total && <Pagination page={page} perPage={perPage} total={list.data.total} onPage={setPage} onPerPage={(currentPerPage) => { setPerPage(currentPerPage); setPage(1); }} />}
    >
      <CreateAccountDialog open={creating} onClose={() => setCreating(false)} onCreated={setTemp} />
      <EditRolesDialog account={editing} onClose={() => setEditing(null)} />
      <TemporaryPasswordDialog data={temp} onClose={() => setTemp(null)} />
      <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={busy}
        confirmLabel={confirm ? CONFIRM_TEXT[confirm.kind].label : ''}
        message={confirm ? CONFIRM_TEXT[confirm.kind].message(confirm.account.full_name) : ''}
        onConfirm={runConfirm} />
    </ListPage>
  );
}
