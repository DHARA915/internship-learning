import { useId, useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ColorTag } from '@/components/common/ColorTag';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import { EmptyState } from '@/components/common/EmptyState';
import type { Faq } from '../../types/faq.types';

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
  const toggle = (id: number) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <ul className="space-y-2 p-1">
      {faqs.map((f) => (
        <FaqItem key={f.id} faq={f} open={open.has(f.id)} onToggle={() => toggle(f.id)} showCategory={showCategory}
          actions={[
            ...(onEdit ? [{ label: 'Edit', onSelect: () => onEdit(f) }] : []),
            ...(onDelete ? [{ label: 'Delete', onSelect: () => onDelete(f), tone: 'danger' as const }] : []),
          ]} />
      ))}
    </ul>
  );
}

function FaqItem({ faq, open, onToggle, showCategory, actions }: { faq: Faq; open: boolean; onToggle: () => void; showCategory?: boolean; actions: MenuAction[] }) {
  const panel = useId();
  return (
    <li className="overflow-hidden rounded-md border border-primary-line">
      <div className="flex items-center gap-2 bg-accent pr-2">
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left text-sm text-primary">
          <span className="min-w-[160px] flex-1 font-medium">{faq.question}</span>
          <span className="flex flex-wrap items-center gap-1.5">
            {showCategory && <span className="rounded-full bg-card px-2 py-px text-[11px] text-text-soft">{faq.category_title}</span>}
            {faq.tags.map((t) => <ColorTag key={t.id} name={t.name} color={t.color} />)}
          </span>
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} />
        </button>
        <ActionsMenu label={`Actions for ${faq.question}`} actions={actions} />
      </div>
      {open && <div id={panel} className="px-4 py-3 text-sm whitespace-pre-line text-foreground">{faq.answer}</div>}
    </li>
  );
}
