import { useState } from 'react';
import { SquarePlus, Users } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useRoles } from '@/hooks/queries/settings/useRoles';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { SettingsTabs } from '../../../components/SettingsTabs';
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
  const selected = roles.find((r) => r.id === selectedId) ?? roles[0];

  return (
    <div>
      <SettingsTabs />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Roles &amp; permissions</h1>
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
              {roles.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)} aria-current={selected?.id === r.id ? 'true' : undefined}
                    className={cn('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors',
                      selected?.id === r.id ? 'bg-accent font-semibold text-primary' : 'hover:bg-muted')}>
                    <span className="min-w-0 truncate">{r.name}</span>
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground" title={r.auto_rule ? 'Given automatically' : `${r.user_count} active logins`}>
                      {r.auto_rule ? 'Auto' : <><Users className="size-3" />{r.user_count}</>}
                    </span>
                  </button>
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

      <CreateRoleDialog open={creating} roles={roles} onClose={() => setCreating(false)} onCreated={(r) => setSelectedId(r.id)} />
    </div>
  );
}
