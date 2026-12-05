import { useState } from 'react';
import { ArrowLeft, CircleHelp, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { SearchInput } from '@/components/common/SearchInput';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useFaqCategory, useFaqs } from '@/hooks/queries/employee/useFaq';
import { TabPanel } from '../TabPanel';
import { FaqManagedList } from './FaqManagedList';
import { FaqTagFilter } from './FaqTagFilter';

/** Horilla "View FAQs": Back, search, tag filter, Create, and the category's FAQs as an accordion. */
export function FaqCategoryView({ categoryId, onBack }: { categoryId: number; onBack: () => void }) {
  const { can } = usePermission();
  const [search, setSearch] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);
  const query = useDebounce(search.trim(), 300);
  const { data: category, error: categoryError } = useFaqCategory(categoryId);
  const { data: faqs = [], isLoading, error } = useFaqs({ categoryId, search: query || undefined, tagIds });
  const filtered = !!query || tagIds.length > 0;

  const back = <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="size-4" /> Back</Button>;
  if (categoryError) {
    return <TabPanel title="FAQs" top={back}><EmptyState icon={CircleHelp} title={categoryError.message} /></TabPanel>;
  }

  return (
    <TabPanel title={category ? `${category.title} FAQs` : 'FAQs'} top={back} description={category?.description ?? undefined} actions={<>
      <SearchInput value={search} onChange={setSearch} />
      <FaqTagFilter value={tagIds} onChange={setTagIds} />
      {can(PERMISSIONS.faq.create) && <Button onClick={() => setCreating(true)}><SquarePlus className="size-4" /> Create</Button>}
    </>}>
      {isLoading ? <PageLoader inline /> : error ? <EmptyState icon={CircleHelp} title={error.message} /> : (
        <FaqManagedList faqs={faqs} categoryId={categoryId} creating={creating} onCreateClose={() => setCreating(false)}
          empty={filtered ? 'No FAQs match your search or filter' : 'There are no FAQs in this category yet'} />
      )}
    </TabPanel>
  );
}
