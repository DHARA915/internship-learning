import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, CircleX, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { Badge } from '@/components/ui/badge';
import { PageLoader } from '@/components/common/PageLoader';
import { ColorTagList } from '@/components/common/ColorTagList';
import { cn } from '@/lib/cn';
import { useFaqMutations, useFaqTags, useFaqTemplates } from '@/hooks/queries/employee/useFaq';
import type { FaqTemplate } from '../../types/faq.types';

const DEFAULT_TAG_COLOR = '#806d8d';

/**
 * Horilla "Load FAQs": prewritten FAQs grouped by category. Tick single FAQs, a whole category or everything, then Add.
 * FAQs already in the tab are marked Added and cannot be ticked.
 */
export function LoadFaqsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: templates = [], isLoading, error } = useFaqTemplates(open);
  const { data: tags = [] } = useFaqTags();
  const { loadTemplates } = useFaqMutations();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => { if (open) { setSelected(new Set()); setExpanded(null); } }, [open]);

  const groups = useMemo(() => {
    const map = new Map<string, FaqTemplate[]>();
    for (const faqTemplate of templates) map.set(faqTemplate.category, [...(map.get(faqTemplate.category) ?? []), faqTemplate]);
    return [...map];
  }, [templates]);
  const colorOf = useMemo(() => {
    const byName = new Map(tags.map((tag) => [tag.name.toLowerCase(), tag.color]));
    return (name: string) => byName.get(name.toLowerCase()) ?? DEFAULT_TAG_COLOR;
  }, [tags]);

  const available = (list: FaqTemplate[]) => list.filter((faqTemplate) => !faqTemplate.loaded).map((faqTemplate) => faqTemplate.id);
  const setMany = (ids: number[], enabled: boolean) => setSelected((previousSelected) => {
    const next = new Set(previousSelected);
    ids.forEach((id) => (enabled ? next.add(id) : next.delete(id)));
    return next;
  });

  const add = () => loadTemplates.mutate([...selected], {
    onSuccess: ({ added, skipped }) => {
      if (added) toast.success(`${added} ${added === 1 ? 'FAQ' : 'FAQs'} added successfully.`);
      if (skipped.length) toast.warning(`Already exists: ${skipped.join(', ')}`);
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });
  const busy = loadTemplates.isPending;

  return (
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && !busy && onClose()}>
      {open && (
        <DialogContent size="lg" className="sm:w-[760px]" title="Load FAQs" footer={<>
          <span className="mr-auto self-center text-xs text-text-soft">{selected.size} selected</span>
          <Button disabled={busy || !selected.size} onClick={add}>{busy ? 'Adding…' : 'Add'}</Button>
        </>}>
          {isLoading ? <PageLoader inline /> : error ? <p className="text-sm text-destructive">{error.message}</p> : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setMany(available(templates), true)}><CheckCheck className="size-4" /> Select All FAQs</Button>
                <Button size="sm" variant="secondary" onClick={() => setSelected(new Set())}><CircleX className="size-4" /> Unselect All FAQs</Button>
              </div>

              {groups.map(([category, list]) => {
                const ids = available(list);
                const picked = ids.filter((id) => selected.has(id)).length;
                const isOpen = expanded === category;
                return (
                  <section key={category} className="overflow-hidden rounded-md border border-primary-line">
                    <Button variant="bare" type="button" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : category)}
                      className="flex w-full items-center gap-2 bg-accent px-4 py-2.5 text-left text-sm font-medium text-primary">
                      <span className="flex-1">{category}</span>
                      {!!picked && <span className="text-xs font-normal text-text-soft">{picked} selected</span>}
                      {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                    </Button>
                    {isOpen && (
                      <div className="p-3">
                        {ids.length ? (
                          <label className="mb-2 flex cursor-pointer items-center justify-end gap-2 text-xs text-text-soft">
                            Select all in {category}
                            <FormField type="checkbox" name="select-category" inputClassName="size-4 accent-primary" value={picked === ids.length}
                              indeterminate={picked > 0 && picked < ids.length} onChange={(checked) => setMany(ids, checked)} />
                          </label>
                        ) : <p className="mb-2 text-right text-xs text-text-soft">All FAQs of {category} are added</p>}
                        <div className="grid max-h-[340px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                          {list.map((faqTemplate) => (
                            <label key={faqTemplate.id} className={cn('flex flex-col gap-2 rounded-md border p-3 text-sm',
                              faqTemplate.loaded ? 'border-border opacity-60' : 'cursor-pointer border-border hover:border-primary-line',
                              selected.has(faqTemplate.id) && 'border-primary bg-accent/50')}>
                              <span className="flex items-start gap-2">
                                <span className="flex-1 font-medium text-foreground">{faqTemplate.question}</span>
                                {faqTemplate.loaded ? <Badge tone="neutral">Added</Badge> : (
                                  <FormField type="checkbox" name="select-faq" className="mt-0.5" inputClassName="size-4 shrink-0 accent-primary" aria-label={faqTemplate.question}
                                    value={selected.has(faqTemplate.id)} onChange={(checked) => setMany([faqTemplate.id], checked)} />
                                )}
                              </span>
                              <span className="line-clamp-3 text-xs text-text-soft">{faqTemplate.answer}</span>
                              <ColorTagList tags={faqTemplate.tags.map((name) => ({ name, color: colorOf(name) }))} />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
