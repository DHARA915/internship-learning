import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export interface QuickFilter {
  /** The filter this chip sets (the same key the Filter drawer uses). */
  key: string;
  value: string;
  label: string;
  /** Tailwind background class of the small round dot before the label. */
  dot?: string;
  /** Text colour class while the chip is not active (an active chip always looks like every other active chip). */
  text?: string;
}

interface QuickFiltersProps {
  items: readonly QuickFilter[];
  /** The filters in force, by key; a chip is active when its key holds its value. */
  values: Record<string, string | undefined>;
  /** Clicking a chip sets its filter; clicking it again clears it. */
  onToggle: (key: string, value: string) => void;
  label?: string;
}

/**
 * The legend chips above a list (Horilla): one click filters, a second click clears. Every list uses this one component, so the chips of Attendances
 * and the leave pages look and behave the same. Chips and the Filter drawer share one set of values, so they never disagree.
 */
export function QuickFilters({ items, values, onToggle, label = 'Quick filters' }: QuickFiltersProps) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2 max-md:gap-1.5" role="group" aria-label={label}>
      {items.map((item) => {
        const active = values[item.key] === item.value;
        return (
          <Button key={`${item.key}-${item.value}`} variant="outline" size="sm" aria-pressed={active} onClick={() => onToggle(item.key, item.value)}
            className={cn('h-[34px] px-4 max-md:px-2.5', active ? 'border-primary text-primary' : item.text)}>
            {item.dot && <span className={cn('size-3 rounded-full', item.dot)} />} {item.label}
          </Button>
        );
      })}
    </div>
  );
}
