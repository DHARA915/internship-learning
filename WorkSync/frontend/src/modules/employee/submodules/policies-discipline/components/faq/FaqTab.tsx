import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CircleHelp, Download, Settings, SquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { FormField } from '@/components/common/form-field';
import { TOOLBAR_SEARCH } from '@/components/common/toolbarRow';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useFaqCategories, useFaqCategoryUsage, useFaqMutations, useFaqs } from '@/hooks/queries/employee/useFaq';
import { TOOLBAR_SEARCH_CLASS, type PolicyTabConfig } from '../../constants/policiesDiscipline.tabs';
import type { FaqCategory } from '../../types/faq.types';
import { TabPanel } from '../TabPanel';
import { CardGrid } from '../ContentCard';
import { LoadFaqsDialog } from './LoadFaqsDialog';
import { FaqCategoryCard } from './FaqCategoryCard';
import { FaqCategoryFormDialog } from './FaqCategoryFormDialog';
import { FaqCategoryView } from './FaqCategoryView';
import { FaqManagedList } from './FaqManagedList';
import { useListValue } from '@/hooks/store/useListValue';

const faqPermissions = PERMISSIONS.faq;

/**
 * FAQ tab: category cards (HR creates, edits and deletes them); "View FAQs" opens a category (?category=id).
 * Searching here looks through every FAQ. Employees and managers read and search only.
 */
export function FaqTab({ tab }: { tab: PolicyTabConfig }) {
  const [params, setParams] = useSearchParams();
  const categoryId = Number(params.get('category')) || null;
  const openCategory = (id: number | null) => setParams((prev) => {
    if (id) prev.set('category', String(id)); else prev.delete('category');
    return prev;
  });

  if (categoryId) return <FaqCategoryView categoryId={categoryId} onBack={() => openCategory(null)} />;
  return <FaqCategories tab={tab} onOpen={openCategory} />;
}

function FaqCategories({ tab, onOpen }: { tab: PolicyTabConfig; onOpen: (id: number) => void }) {
  const { can } = usePermission();
  const [search, setSearch] = useListValue<string>('employee.policies-discipline.faq', 'search', '');
  const query = useDebounce(search.trim(), 300);
  const categories = useFaqCategories();
  const results = useFaqs({ search: query }, !!query);
  const { removeCategory } = useFaqMutations();
  const [form, setForm] = useState<'new' | FaqCategory | null>(null);
  const [deleting, setDeleting] = useState<FaqCategory | null>(null);
  const [loading, setLoading] = useState(false);
  const usage = useFaqCategoryUsage(deleting?.id ?? null);

  const runDelete = () => deleting && removeCategory.mutate(deleting.id, {
    onSuccess: () => toast.success('FAQ category deleted successfully.'),
    onError: (err) => toast.error(err.message),
    onSettled: () => setDeleting(null),
  });

  const list = categories.data ?? [];
  const body = query ? (
    results.isLoading ? <PageLoader inline /> : <FaqManagedList faqs={results.data ?? []} showCategory empty={`No FAQs match "${query}"`} />
  ) : categories.isLoading ? <PageLoader inline /> : categories.error ? (
    <EmptyState icon={CircleHelp} title={categories.error.message}><Button variant="link" onClick={() => void categories.refetch()}>Retry</Button></EmptyState>
  ) : !list.length ? (
    <EmptyState icon={CircleHelp} title="No FAQ categories yet" />
  ) : (
    <CardGrid>
      {list.map((faqCategory) => (
        <FaqCategoryCard key={faqCategory.id} category={faqCategory} onView={() => onOpen(faqCategory.id)}
          onEdit={can(faqPermissions.edit) ? () => setForm(faqCategory) : undefined}
          onDelete={can(faqPermissions.delete) ? () => setDeleting(faqCategory) : undefined} />
      ))}
    </CardGrid>
  );

  return (
    <TabPanel title={tab.title} actions={<>
      <FormField type="search" name="search" className={TOOLBAR_SEARCH.field} inputClassName={TOOLBAR_SEARCH_CLASS} value={search} onChange={setSearch} placeholder="Search in FAQs..." />
      {can(faqPermissions.create) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="toolbar" className="px-5"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setLoading(true)}><Download className="size-4" /> Load FAQs</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {can(faqPermissions.create) && <Button size="toolbar" onClick={() => setForm('new')}><SquarePlus className="size-4" /> Create</Button>}
    </>}>
      {body}
      <FaqCategoryFormDialog target={form} onClose={() => setForm(null)} />
      <LoadFaqsDialog open={loading} onClose={() => setLoading(false)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={removeCategory.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={runDelete} onOpenChange={(open) => !open && setDeleting(null)} />
    </TabPanel>
  );
}
