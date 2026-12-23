import { useState } from 'react';
import { SquarePlus, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { FormField } from '@/components/common/form-field';
import { TOOLBAR_SEARCH } from '@/components/common/toolbarRow';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePolicies, usePolicy, usePolicyMutations, usePolicyUsage } from '@/hooks/queries/employee/usePolicies';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { TOOLBAR_SEARCH_CLASS, type PolicyTabConfig } from '../../constants/policiesDiscipline.tabs';
import type { PolicyListItem } from '../../types/policy.types';
import { TabPanel } from '../TabPanel';
import { CardGrid } from '../ContentCard';
import { PolicyCard } from './PolicyCard';
import { PolicyFormDialog } from './PolicyFormDialog';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { PolicyBody } from './PolicyBody';
import { useListValue } from '@/hooks/store/useListValue';

const policyPermissions = PERMISSIONS.policy;

/**
 * Policies tab: search, Create, and a card grid. Employees see the published policies meant for them;
 * HR (create / edit / publish / delete) sees every policy with draft and audience badges.
 */
export function PoliciesTab({ tab }: { tab: PolicyTabConfig }) {
  const { can } = usePermission();
  const allowed = { create: can(policyPermissions.create), edit: can(policyPermissions.edit), publish: can(policyPermissions.publish), delete: can(policyPermissions.delete) };
  const manage = Object.values(allowed).some(Boolean);

  const [search, setSearch] = useListValue<string>('employee.policies-discipline.policies', 'search', '');
  const query = useDebounce(search.trim(), 300);
  const { data: policies = [], isLoading, error, refetch } = usePolicies({ search: query || undefined });
  // New, edited, published or deleted policies show up at once for everyone who has this page open.
  useLiveRefresh(LIVE_TOPICS.policies, queryKeys.policies.all);
  const { publish, remove } = usePolicyMutations();

  const [form, setForm] = useState<'new' | number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const viewedPolicy = usePolicy(viewing);
  const [deleting, setDeleting] = useState<PolicyListItem | null>(null);
  const usage = usePolicyUsage(deleting?.id ?? null);

  const togglePublish = (policyListItem: PolicyListItem) => publish.mutate({ id: policyListItem.id, published: !policyListItem.is_published }, {
    onSuccess: () => toast.success(policyListItem.is_published ? 'Policy unpublished.' : 'Policy published.'),
    onError: (err) => toast.error(err.message),
  });
  const runDelete = () => deleting && remove.mutate(deleting.id, {
    onSuccess: () => toast.success('Policy deleted successfully.'),
    onError: (err) => toast.error(err.message),
    onSettled: () => setDeleting(null),
  });

  return (
    <TabPanel title={tab.title} actions={<>
      <FormField type="search" name="search" className={TOOLBAR_SEARCH.field} inputClassName={TOOLBAR_SEARCH_CLASS} value={search} onChange={setSearch} />
      {allowed.create && <Button size="toolbar" onClick={() => setForm('new')}><SquarePlus className="size-4" /> Create</Button>}
    </>}>
        {isLoading ? <PageLoader inline /> : error ? (
          <EmptyState icon={FileText} title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>
        ) : !policies.length ? (
          <EmptyState icon={FileText} title={query ? `No policies match "${query}"` : 'No policies available at the moment'} />
        ) : (
          <CardGrid>
            {policies.map((policy) => (
              <PolicyCard key={policy.id} policy={policy} manage={manage} onView={() => setViewing(policy.id)}
                onEdit={allowed.edit ? () => setForm(policy.id) : undefined}
                onDelete={allowed.delete ? () => setDeleting(policy) : undefined}
                onTogglePublish={allowed.publish ? () => togglePublish(policy) : undefined}
                publishing={publish.isPending && publish.variables?.id === policy.id} />
            ))}
          </CardGrid>
        )}

      <PolicyFormDialog target={form} onClose={() => setForm(null)} />
      {viewing !== null && (
        <RecordDetailDialog title={viewedPolicy.data?.title ?? 'Policy'} size="xl" onClose={() => setViewing(null)}>
          <PolicyBody policy={viewedPolicy} />
        </RecordDetailDialog>
      )}
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={runDelete} onOpenChange={(open) => !open && setDeleting(null)} />
    </TabPanel>
  );
}
