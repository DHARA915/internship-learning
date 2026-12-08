import { useState } from 'react';
import { SquarePlus, Users } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useRoles } from '@/hooks/queries/settings/useRoles';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { RoleEditor } from '../components/RoleEditor';
import { CreateRoleDialog } from '../components/CreateRoleDialog';

/** Settings → Roles & permissions: what each role may do, and how far it reaches. */
export default function RolesPage() {
  useDocumentTitle('Roles & permissions');
  const { can } = usePermission();
  const { data, isPending, isError, error, refetch } = useRoles();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const roles = data?.data ?? [];
  const selected = roles.find((role) => role.id === selectedId) ?? roles[0];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Roles &amp; permissions</h2>
          <p className="text-xs text-muted-foreground">Access is denied unless a role grants it. When someone has several roles, the widest access wins.</p>
        </div>
        {can(P.role.edit) && <Button onClick={() => setCreating(true)}><SquarePlus className="size-4" /> Create role</Button>}
      </div>

      {isPending ? <PageLoader inline /> : isError ? (
        <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav aria-label="Roles" className="rounded-xl bg-card p-2 shadow-card">
            <ul className="space-y-1">
              {roles.map((role) => (
                <li key={role.id}>
                  <Button variant="bare" type="button" onClick={() => setSelectedId(role.id)} aria-current={selected?.id === role.id ? 'true' : undefined}
                    className={cn('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors',
                      selected?.id === role.id ? 'bg-accent font-semibold text-primary' : 'hover:bg-muted')}>
                    <span className="min-w-0 truncate">{role.name}</span>
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground" title={role.auto_rule ? 'Given automatically' : `${role.user_count} active logins`}>
                      {role.auto_rule ? 'Auto' : <><Users className="size-3" />{role.user_count}</>}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="rounded-xl bg-card p-5 shadow-card">
            {selected && data && <RoleEditor key={`${selected.id}-${JSON.stringify(selected.grants)}`} role={selected} roles={roles} catalog={data.catalog}
              onDeleted={() => setSelectedId(null)} />}
          </div>
        </div>
      )}

      <CreateRoleDialog open={creating} roles={roles} onClose={() => setCreating(false)} onCreated={(role) => setSelectedId(role.id)} />
    </div>
  );
}
