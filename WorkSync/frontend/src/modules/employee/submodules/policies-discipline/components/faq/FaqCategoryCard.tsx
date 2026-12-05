import { Button } from '@/components/ui/button';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import type { FaqCategory } from '../../types/faq.types';

interface Props { category: FaqCategory; onView: () => void; onEdit?: () => void; onDelete?: () => void }

/** Horilla FAQ category card: title with a ⋮ menu (Edit / Delete), description, and View FAQs. */
export function FaqCategoryCard({ category: c, onView, onEdit, onDelete }: Props) {
  const actions: MenuAction[] = [
    ...(onEdit ? [{ label: 'Edit', onSelect: onEdit }] : []),
    ...(onDelete ? [{ label: 'Delete', onSelect: onDelete, tone: 'danger' as const }] : []),
  ];
  return (
    <article aria-label={c.title} className="flex flex-col rounded-md border border-border bg-card p-5 shadow-card">
      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-[15px] font-semibold break-words">{c.title}</h3>
        <ActionsMenu label={`Actions for ${c.title}`} actions={actions} />
      </div>
      <p className="mb-3 line-clamp-3 flex-1 text-sm text-text-soft">{c.description || 'No description'}</p>
      <p className="mb-2 text-xs text-muted-foreground">{c.faq_count} {c.faq_count === 1 ? 'question' : 'questions'}</p>
      <Button variant="outline" fullWidth onClick={onView}>View FAQs</Button>
    </article>
  );
}
