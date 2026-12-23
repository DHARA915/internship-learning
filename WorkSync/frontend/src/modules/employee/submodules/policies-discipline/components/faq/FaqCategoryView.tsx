import { useMemo, useState } from 'react';
import { ArrowLeft, CircleHelp, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { FormField } from '@/components/common/form-field';
import { TOOLBAR_SEARCH } from '@/components/common/toolbarRow';
import { AppliedFilters, type AppliedFilter } from '@/components/common/FilterDrawer';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useFaqCategory, useFaqs, useFaqTags } from '@/hooks/queries/employee/useFaq';
import { TOOLBAR_SEARCH_CLASS } from '../../constants/policiesDiscipline.tabs';
import { TabPanel } from '../TabPanel';
import { FaqManagedList } from './FaqManagedList';
import { FaqTagFilter } from './FaqTagFilter';
import { useListValue } from '@/hooks/store/useListValue';

/**
 * Horilla "View FAQs": Back, then search and tag filter within this category, shown as removable chips, and Create.
 * The FAQs are an accordion.
 */
export function FaqCategoryView({ categoryId, onBack }: { categoryId: number; onBack: () => void }) {
  const { can } = usePermission();
  const [search, setSearch] = useListValue<string>(`employee.policies-discipline.faq.${categoryId}`, 'search', '');
  const [tagIds, setTagIds] = useListValue<number[]>(`employee.policies-discipline.faq.${categoryId}`, 'tags', []);
  const [creating, setCreating] = useState(false);
  const query = useDebounce(search.trim(), 300);
  const { data: category, error: categoryError } = useFaqCategory(categoryId);
  const { data: tags = [] } = useFaqTags();
  const { data: faqs = [], isLoading, error } = useFaqs({ categoryId, search: query || undefined, tagIds });

  const chips = useMemo<AppliedFilter[]>(() => {
    const names = tags.filter((tag) => tagIds.includes(tag.id)).map((tag) => tag.name);
    return [
      ...(query ? [{ key: 'search', label: 'Search', value: query }] : []),
      ...(names.length ? [{ key: 'tags', label: 'Tags', value: names.join(', ') }] : []),
    ];
  }, [query, tags, tagIds]);
  const removeChip = (key: string) => (key === 'search' ? setSearch('') : setTagIds([]));
  const clearAll = () => { setSearch(''); setTagIds([]); };

  const back = <Button variant="muted" size="sm" onClick={onBack}><ArrowLeft className="size-4" /> Back</Button>;
  if (categoryError) {
    return <TabPanel title="FAQs" top={back}><EmptyState icon={CircleHelp} title={categoryError.message} /></TabPanel>;
  }

  return (
    <TabPanel title={category ? `${category.title} FAQs` : 'FAQs'} top={back} actions={<>
      <FormField type="search" name="search" className={TOOLBAR_SEARCH.field} inputClassName={TOOLBAR_SEARCH_CLASS} value={search} onChange={setSearch} placeholder={category ? `Search in ${category.title}` : 'Search'} />
      <FaqTagFilter value={tagIds} onChange={setTagIds} />
      {can(PERMISSIONS.faq.create) && <Button size="toolbar" onClick={() => setCreating(true)}><SquarePlus className="size-4" /> Create</Button>}
    </>}>
      <div className="px-1.5"><AppliedFilters items={chips} onRemove={removeChip} onClearAll={clearAll} /></div>
      {isLoading ? <PageLoader inline /> : error ? <EmptyState icon={CircleHelp} title={error.message} /> : (
        <FaqManagedList faqs={faqs} categoryId={categoryId} creating={creating} onCreateClose={() => setCreating(false)}
          empty={chips.length ? 'No FAQs match your search or filter' : 'There are no FAQs in this category yet'} />
      )}
    </TabPanel>
  );
}
