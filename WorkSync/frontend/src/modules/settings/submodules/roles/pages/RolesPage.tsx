import { useState } from 'react';
import { SquarePlus, Users } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useRoles } from '@/hooks/queries/settings/useRoles';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { RoleEditor } from '../components/RoleEditor';
import { NO_PERMISSION_FILTER } from '../constants/role.labels';
import type { PermissionFilter } from '../types/role.types';
import { CreateRoleDialog } from '../components/CreateRoleDialog';

/** Settings → Roles & permissions: what each role may do, and how far it reaches. */
export default function RolesPage() {
  useDocumentTitle('Roles & permissions');
  const { can } = usePermission();
  const { data, isPending, isError, error, refetch } = useRoles();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Kept here so the search and filters stay when another role is chosen.
  const [permissionFilter, setPermissionFilter] = useState<PermissionFilter>(NO_PERMISSION_FILTER);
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
        <div className="rounded-xl bg-card p-5 shadow-card">
          {/* Roles are picked here, so the permissions below have the whole width of the page. */}
          <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-border pb-5">
            <FormField type="select" name="role" label="Role" className="w-full sm:w-72" clearable={false} value={selected ? String(selected.id) : ''}
              options={roles.map((role) => ({ value: String(role.id), label: role.name }))} onChange={(value) => value && setSelectedId(Number(value))} />
            {selected && (
              <p className="flex items-center gap-1 pb-2 text-xs text-muted-foreground">
                {selected.auto_rule ? 'Given automatically' : <><Users className="size-3" /> {selected.user_count} active {selected.user_count === 1 ? 'login' : 'logins'}</>}
              </p>
            )}
          </div>
          {selected && data && <RoleEditor key={`${selected.id}-${JSON.stringify(selected.grants)}`} role={selected} roles={roles} catalog={data.catalog} initialFilter={permissionFilter} onFilterChange={setPermissionFilter}
            onDeleted={() => setSelectedId(null)} />}
        </div>
      )}

      <CreateRoleDialog open={creating} roles={roles} onClose={() => setCreating(false)} onCreated={(role) => setSelectedId(role.id)} />
    </div>
  );
}
