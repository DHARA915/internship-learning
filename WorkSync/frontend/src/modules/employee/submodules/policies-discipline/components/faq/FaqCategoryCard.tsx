import { Button } from '@/components/ui/button';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import type { FaqCategory } from '../../types/faq.types';
import { ContentCard } from '../ContentCard';

interface Props { category: FaqCategory; onView: () => void; onEdit?: () => void; onDelete?: () => void }

/** Horilla FAQ category card: title with a ⋮ menu (Edit / Delete), description, and View FAQs. */
export function FaqCategoryCard({ category: c, onView, onEdit, onDelete }: Props) {
  const actions: MenuAction[] = [
    ...(onEdit ? [{ label: 'Edit', onSelect: onEdit }] : []),
    ...(onDelete ? [{ label: 'Delete', onSelect: onDelete, tone: 'danger' as const }] : []),
  ];
  return (
    <ContentCard title={c.title} actions={actions.length ? <ActionsMenu label={`Actions for ${c.title}`} actions={actions} /> : undefined}
      footer={<Button variant="light" fullWidth onClick={onView}>View FAQs</Button>}>
      <p className="line-clamp-3">{c.description || 'None'}</p>
    </ContentCard>
  );
}
