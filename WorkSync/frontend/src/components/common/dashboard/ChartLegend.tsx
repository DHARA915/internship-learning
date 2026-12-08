import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

export interface LegendItem { name: string; color: string; value?: number }

interface Props {
  items: LegendItem[];
  /** Pills shown before the "+N more" button (default 3). */
  limit?: number;
  /** Text of the button that opens the rest, e.g. n => `+${n} Departments` (default "+N more"). */
  moreLabel?: (hidden: number) => string;
}

/** A row of pills (coloured dot, name, optional value) with a dashed "+N more" button that opens the rest (and "Show less"). */
export function ChartLegend({ items, limit = 3, moreLabel = (count) => `+${count} more` }: Props) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  const hidden = items.length - limit;
  return (
    <ul className="mt-3 flex flex-wrap items-center justify-center gap-2" aria-label="Legend">
      {shown.map((legendItem) => (
        <li key={legendItem.name} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs">
          <span className="size-2 rounded-full" style={{ background: legendItem.color }} />{legendItem.name}{legendItem.value !== undefined && <span className="text-text-soft">{legendItem.value}</span>}
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <Button variant="bare" type="button" onClick={() => setAll((previousAll) => !previousAll)} className={cn('rounded-full border border-dashed border-primary-line px-3 py-1 text-xs font-medium text-primary hover:bg-accent')}>
            {all ? 'Show less' : moreLabel(hidden)}
          </Button>
        </li>
      )}
    </ul>
  );
}
