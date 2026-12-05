import { useState } from 'react';
import { SquarePlus, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { SearchInput } from '@/components/common/SearchInput';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePolicies, usePolicyMutations } from '@/hooks/queries/employee/usePolicies';
import type { PolicyTabConfig } from '../../constants/policiesDiscipline.tabs';
import type { PolicyListItem } from '../../types/policy.types';
import { PolicyCard } from './PolicyCard';
import { PolicyFormDialog } from './PolicyFormDialog';
import { PolicyViewDialog } from './PolicyViewDialog';

const P = PERMISSIONS.policy;

/**
 * Policies tab: search, Create, and a card grid. Employees see the published policies meant for them;
 * HR (create / edit / publish / delete) sees every policy with draft and audience badges.
 */
export function PoliciesTab({ tab }: { tab: PolicyTabConfig }) {
  const { can } = usePermission();
  const allowed = { create: can(P.create), edit: can(P.edit), publish: can(P.publish), delete: can(P.delete) };
  const manage = Object.values(allowed).some(Boolean);

  const [search, setSearch] = useState('');
  const query = useDebounce(search.trim(), 300);
  const { data: policies = [], isLoading, error, refetch } = usePolicies({ search: query || undefined });
  const { publish, remove } = usePolicyMutations();

  const [form, setForm] = useState<'new' | number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<PolicyListItem | null>(null);

  const togglePublish = (p: PolicyListItem) => publish.mutate({ id: p.id, published: !p.is_published }, {
    onSuccess: () => toast.success(p.is_published ? 'Policy unpublished.' : 'Policy published.'),
    onError: (err) => toast.error(err.message),
  });
  const runDelete = () => deleting && remove.mutate(deleting.id, {
    onSuccess: () => toast.success('Policy deleted successfully.'),
    onError: (err) => toast.error(err.message),
    onSettled: () => setDeleting(null),
  });

  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-2.5 sm:px-4">
        <h2 className="text-[15px] font-semibold">{tab.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} />
          {allowed.create && <Button onClick={() => setForm('new')}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mt-1 mb-3 text-xs text-text-soft">{manage ? tab.description : 'Company policies shared with you.'}</p>
        {isLoading ? <PageLoader inline /> : error ? (
          <EmptyState icon={FileText} title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>
        ) : !policies.length ? (
          <EmptyState icon={FileText} title={query ? `No policies match "${query}"` : 'No policies available at the moment'} />
        ) : (
          <div className="grid gap-3 p-1 sm:grid-cols-2 xl:grid-cols-3">
            {policies.map((p) => (
              <PolicyCard key={p.id} policy={p} manage={manage} onView={() => setViewing(p.id)}
                onEdit={allowed.edit ? () => setForm(p.id) : undefined}
                onDelete={allowed.delete ? () => setDeleting(p) : undefined}
                onTogglePublish={allowed.publish ? () => togglePublish(p) : undefined}
                publishing={publish.isPending && publish.variables?.id === p.id} />
            ))}
          </div>
        )}
      </div>

      <PolicyFormDialog target={form} onClose={() => setForm(null)} />
      <PolicyViewDialog id={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} busy={remove.isPending}
        message={deleting ? `Are you sure you want to delete the policy "${deleting.title}"? Its files are deleted too.` : ''} onConfirm={runDelete} />
    </section>
  );
}
