import { useId, useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ColorTagList } from '@/components/common/ColorTagList';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import { EmptyState } from '@/components/common/EmptyState';
import type { Faq } from '../../types/faq.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface Props {
  faqs: Faq[];
  /** Search across categories: show which category each question is in. */
  showCategory?: boolean;
  empty: string;
  onEdit?: (faq: Faq) => void;
  onDelete?: (faq: Faq) => void;
}

/** Horilla FAQ accordion: question, tags, ⌄ and ⋮ (Edit / Delete); the answer opens below. */
export function FaqList({ faqs, showCategory, empty, onEdit, onDelete }: Props) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  if (!faqs.length) return <EmptyState icon={CircleHelp} title={empty} />;
  const toggle = (id: number) => setOpen((previousOpen) => { const updated = new Set(previousOpen); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });
  return (
    <ul className="space-y-2 p-1">
      {faqs.map((faq) => (
        <FaqItem key={faq.id} faq={faq} open={open.has(faq.id)} onToggle={() => toggle(faq.id)} showCategory={showCategory}
          actions={[
            ...(onEdit ? [{ label: 'Edit', onSelect: () => onEdit(faq) }] : []),
            ...(onDelete ? [{ label: 'Delete', onSelect: () => onDelete(faq), tone: 'danger' as const }] : []),
          ]} />
      ))}
    </ul>
  );
}

function FaqItem({ faq, open, onToggle, showCategory, actions }: { faq: Faq; open: boolean; onToggle: () => void; showCategory?: boolean; actions: MenuAction[] }) {
  const panel = useId();
  return (
    <li className="overflow-hidden rounded-md border border-primary-line">
      {/* The whole row toggles; the question is the keyboard button, tags and ⋮ stay outside it. */}
      <div className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 bg-accent py-2 pr-2 pl-4" onClick={onToggle}>
        <Button variant="bare" type="button" aria-expanded={open} aria-controls={panel} onClick={(event) => { event.stopPropagation(); onToggle(); }}
          className="min-w-[160px] flex-1 py-1 text-left text-sm font-medium text-primary outline-none focus-visible:underline">
          {faq.question}
        </Button>
        <span className="flex items-center gap-1.5">
          {showCategory && <Badge className="bg-card py-px text-[11px] font-normal">{faq.category_title}</Badge>}
          <ColorTagList tags={faq.tags} />
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-primary transition-transform', open && 'rotate-180')} />
          <span onClick={(event) => event.stopPropagation()}><ActionsMenu label={`Actions for ${faq.question}`} actions={actions} /></span>
        </span>
      </div>
      {open && <div id={panel} className="px-4 py-3 text-sm whitespace-pre-line text-foreground">{faq.answer}</div>}
    </li>
  );
}
