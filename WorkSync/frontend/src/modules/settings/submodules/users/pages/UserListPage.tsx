import { useState } from 'react';
import { toast } from 'sonner';
import { Ban, CircleCheck, EllipsisVertical, KeyRound, LogOut, ShieldCheck, SquarePlus, Unlock } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAccountMutations, useAccounts, useAssignableRoles } from '@/hooks/queries/settings/useAccounts';
import { DataTable } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ACCOUNT_COLUMNS, ACCOUNT_PRIMARY_COLUMN } from '../constants/columns';
import { CreateAccountDialog } from '../components/CreateAccountDialog';
import { EditRolesDialog } from '../components/EditRolesDialog';
import { TemporaryPasswordDialog } from '../components/TemporaryPasswordDialog';
import type { Account, AccountStatus, TemporaryPassword } from '../types/account.types';

type Confirm = { kind: 'reset' | 'deactivate' | 'activate' | 'revoke'; account: Account } | null;

const CONFIRM_TEXT: Record<NonNullable<Confirm>['kind'], { label: string; message: (name: string) => string }> = {
  reset: { label: 'Reset password', message: (name) => `Give ${name} a new temporary password? Their current password stops working and they are signed out everywhere.` },
  deactivate: { label: 'Deactivate', message: (name) => `Deactivate ${name}'s login? They are signed out and can't sign in until it is activated again.` },
  activate: { label: 'Activate', message: (name) => `Activate ${name}'s login so they can sign in again?` },
  revoke: { label: 'Sign out everywhere', message: (name) => `Sign ${name} out on every device? Their password stays the same.` },
};

/** Settings → Users & logins: who can sign in, with which roles. HR creates logins; there is no email step yet. */
export default function UserListPage() {
  useDocumentTitle('Users & logins');
  const { can } = usePermission();
  const { data: session } = useCurrentUser();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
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

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Users &amp; logins</h2>
          <p className="text-xs text-muted-foreground">Who can sign in to WorkSync and which roles they hold.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={(value) => { setSearchText(value); setPage(1); }} placeholder="Search name, username, email" />
          <Select aria-label="Filter by status" className="w-36" value={status} onChange={(event) => { setStatus(event.target.value as AccountStatus | ''); setPage(1); }}>
            <option value="">All logins</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="locked">Locked</option>
          </Select>
          {can(P.account.create) && <Button onClick={() => setCreating(true)}><SquarePlus className="size-4" /> Create login</Button>}
        </div>
      </div>

      <div className="rounded-md bg-card p-2 shadow-card">
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : (
          <DataTable<Account>
            rows={list.data?.data ?? []}
            loading={list.isPending}
            empty={<EmptyState title="No logins found" />}
            primaryColumn={ACCOUNT_PRIMARY_COLUMN}
            columns={ACCOUNT_COLUMNS}
            rowActions={rowActions}
            actionsWidth={rowActions ? 64 : undefined}
          />
        )}
      </div>
      {!!list.data?.total && (
        <div className="mt-4">
          <Pagination page={page} perPage={perPage} total={list.data.total} onPage={setPage} onPerPage={(currentPerPage) => { setPerPage(currentPerPage); setPage(1); }} />
        </div>
      )}

      <CreateAccountDialog open={creating} onClose={() => setCreating(false)} onCreated={setTemp} />
      <EditRolesDialog account={editing} onClose={() => setEditing(null)} />
      <TemporaryPasswordDialog data={temp} onClose={() => setTemp(null)} />
      <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={busy}
        confirmLabel={confirm ? CONFIRM_TEXT[confirm.kind].label : ''}
        message={confirm ? CONFIRM_TEXT[confirm.kind].message(confirm.account.full_name) : ''}
        onConfirm={runConfirm} />
    </div>
  );
}
