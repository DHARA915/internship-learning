import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useFaqTags } from '@/hooks/queries/employee/useFaq';

/** Horilla "Filter" dropdown: pick tags, then Apply (questions with any of the tags). */
export function FaqTagFilter({ value, onChange }: { value: number[]; onChange: (ids: number[]) => void }) {
  const { data: tags = [] } = useFaqTags();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setDraft(value.map(String)); }}>
      <Popover.Trigger asChild>
        <Button variant="outline"><ListFilter className="size-4" /> Filter{value.length > 0 && ` (${value.length})`}</Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-[80] w-[280px] rounded-lg border border-border bg-popover p-4 shadow-pop">
          <FormField type="multiselect" name="filter-tags" label="Tags" placeholder="Choose tags" value={draft} onChange={setDraft}
            options={tags.map((t) => ({ value: String(t.id), label: t.name }))} />
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => { onChange([]); setOpen(false); }}>Clear</Button>
            <Button className="flex-1" onClick={() => { onChange(draft.map(Number)); setOpen(false); }}>Apply</Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
